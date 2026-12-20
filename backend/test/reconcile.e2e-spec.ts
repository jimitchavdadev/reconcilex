import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('ReconcileX Live API Integration', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  }, 20000);

  afterAll(async () => {
    await app.close();
  });

  it('ingests transactions, runs reconciliation, and approves exception', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200);

    const runRes = await request(app.getHttpServer()).post('/api/reconcile/run').expect(201);
    expect(runRes.body.matchedPairs).toBeGreaterThanOrEqual(2);
    expect(runRes.body.exceptionsCreated).toBeGreaterThanOrEqual(1);

    const overview = await request(app.getHttpServer()).get('/api/reconcile/overview').expect(200);
    const openEx = overview.body.exceptions.find((e: { status: string }) => e.status === 'OPEN');
    expect(openEx).toBeDefined();

    const approved = await request(app.getHttpServer())
      .patch(`/api/reconcile/exceptions/${openEx.id}/approve`)
      .send({ approvedBy: 'controller@reconcilex.local' })
      .expect(200);
    expect(approved.body.status).toBe('APPROVED');
  });
});
