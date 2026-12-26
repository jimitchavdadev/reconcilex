import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Role, SourceType } from '@prisma/client';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { hashPassword } from '../src/auth/password.util';
import { PrismaService } from '../src/prisma.module';

describe('ReconcileX API E2E', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let analystToken: string;
  let controllerToken: string;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();

    prisma = app.get(PrismaService);
    await prisma.exceptionItem.deleteMany();
    await prisma.reconciliationMatch.deleteMany();
    await prisma.transactionRecord.deleteMany();
    await prisma.reconciliationRule.deleteMany();

    await prisma.user.upsert({
      where: { email: 'analyst@reconcilex.local' },
      update: { passwordHash: hashPassword('AnalystPass123!'), role: Role.ANALYST, active: true },
      create: { email: 'analyst@reconcilex.local', name: 'Analyst', passwordHash: hashPassword('AnalystPass123!'), role: Role.ANALYST },
    });
    await prisma.user.upsert({
      where: { email: 'controller@reconcilex.local' },
      update: { passwordHash: hashPassword('ControllerPass123!'), role: Role.CONTROLLER, active: true },
      create: { email: 'controller@reconcilex.local', name: 'Controller', passwordHash: hashPassword('ControllerPass123!'), role: Role.CONTROLLER },
    });
    await prisma.reconciliationRule.create({
      data: { name: 'E2E Rule', toleranceCents: 200, dateWindowDays: 3, minSimilarity: 0.3, active: true },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('1. checks live health endpoint (Postgres + Redis)', async () => {
    const res = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(res.body).toMatchObject({ status: 'ok', database: 'up', redis: 'up' });
  });

  it('2. enforces JWT authentication and login validation', async () => {
    await request(app.getHttpServer()).get('/api/reconcile/overview').expect(401);
    await request(app.getHttpServer()).post('/api/reconcile/ingest').send({ items: [] }).expect(401);
    await request(app.getHttpServer()).post('/api/reconcile/run').expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'analyst@reconcilex.local', password: 'WrongPassword!' })
      .expect(401);

    const aRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'analyst@reconcilex.local', password: 'AnalystPass123!' })
      .expect(201);
    analystToken = aRes.body.accessToken;

    const cRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'controller@reconcilex.local', password: 'ControllerPass123!' })
      .expect(201);
    controllerToken = cRes.body.accessToken;
  });

  it('3. validates ingestion DTOs, ingests idempotently, runs reconciliation & enforces RBAC on approval', async () => {
    await request(app.getHttpServer())
      .post('/api/reconcile/ingest')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        items: [{
          source: SourceType.BANK_STATEMENT,
          externalRef: 'BAD-DATE',
          amountCents: 1000,
          bookedDate: 'not-a-date',
          description: 'Invalid date test',
        }],
      })
      .expect(400);

    const batch = [
      { source: SourceType.BANK_STATEMENT, externalRef: 'E2E-1', amountCents: 12500, bookedDate: '2026-03-10T10:00:00Z', description: 'Stripe payout Acme' },
      { source: SourceType.LEDGER, externalRef: 'E2E-1', amountCents: 12500, bookedDate: '2026-03-10T10:05:00Z', description: 'Stripe payout Acme' },
      { source: SourceType.BANK_STATEMENT, externalRef: 'E2E-UNMATCHED', amountCents: 99000, bookedDate: '2026-03-11T10:00:00Z', description: 'Unmatched wire' },
    ];

    const ingest1 = await request(app.getHttpServer())
      .post('/api/reconcile/ingest')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ items: batch })
      .expect(201);
    expect(ingest1.body).toEqual({ ingested: 3, skipped: 0 });

    const ingestDup = await request(app.getHttpServer())
      .post('/api/reconcile/ingest')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ items: batch })
      .expect(201);
    expect(ingestDup.body).toEqual({ ingested: 0, skipped: 3 });

    const runRes = await request(app.getHttpServer())
      .post('/api/reconcile/run')
      .set('Authorization', `Bearer ${analystToken}`)
      .expect(201);
    expect(runRes.body).toEqual({ matchedPairs: 1, exceptionsCreated: 1 });

    const overview = await request(app.getHttpServer())
      .get('/api/reconcile/overview')
      .set('Authorization', `Bearer ${analystToken}`)
      .expect(200);
    expect(overview.body.report.openExceptions).toBe(1);
    const exId = overview.body.exceptions[0].id;

    await request(app.getHttpServer())
      .patch(`/api/reconcile/exceptions/${exId}/approve`)
      .set('Authorization', `Bearer ${analystToken}`)
      .expect(403);

    const approved = await request(app.getHttpServer())
      .patch(`/api/reconcile/exceptions/${exId}/approve`)
      .set('Authorization', `Bearer ${controllerToken}`)
      .expect(200);
    expect(approved.body.status).toBe('APPROVED');
    expect(approved.body.approvedBy).toBe('controller@reconcilex.local');

    await request(app.getHttpServer())
      .patch(`/api/reconcile/exceptions/${exId}/approve`)
      .set('Authorization', `Bearer ${controllerToken}`)
      .expect(409);
  });

  it('4. executes async reconciliation via BullMQ queue', async () => {
    const queued = await request(app.getHttpServer())
      .post('/api/reconcile/run-async')
      .set('Authorization', `Bearer ${analystToken}`)
      .expect(201);
    expect(queued.body.jobId).toBeDefined();

    await new Promise((r) => setTimeout(r, 300));
    const status = await request(app.getHttpServer())
      .get(`/api/reconcile/jobs/${queued.body.jobId}`)
      .set('Authorization', `Bearer ${analystToken}`)
      .expect(200);
    expect(['completed', 'active', 'waiting']).toContain(status.body.state);
  });
});
