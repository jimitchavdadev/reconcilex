import { PrismaClient, Role, SourceType } from '@prisma/client';
import { hashPassword } from '../src/auth/password.util';

const prisma = new PrismaClient();

async function main() {
  const users = [
    {
      email: 'admin@reconcilex.local',
      name: 'ReconcileX Admin',
      password: process.env.SEED_ADMIN_PASSWORD ?? 'AdminPass123!',
      role: Role.ADMIN,
    },
    {
      email: 'controller@reconcilex.local',
      name: 'Finance Controller',
      password: process.env.SEED_CONTROLLER_PASSWORD ?? 'ControllerPass123!',
      role: Role.CONTROLLER,
    },
    {
      email: 'analyst@reconcilex.local',
      name: 'Reconciliation Analyst',
      password: process.env.SEED_ANALYST_PASSWORD ?? 'AnalystPass123!',
      role: Role.ANALYST,
    },
  ];

  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role, passwordHash: hashPassword(u.password) },
      create: { email: u.email, name: u.name, role: u.role, passwordHash: hashPassword(u.password) },
    });
  }

  await prisma.reconciliationRule.upsert({
    where: { name: 'Default Standard Rule' },
    update: {},
    create: {
      name: 'Default Standard Rule',
      toleranceCents: 200,
      dateWindowDays: 3,
      minSimilarity: 0.3,
      active: true,
    },
  });

  const sampleTransactions = [
    {
      source: SourceType.BANK_STATEMENT,
      externalRef: 'PAY-1001',
      amountCents: 125000,
      currency: 'USD',
      bookedDate: new Date('2026-03-10T10:00:00Z'),
      description: 'Stripe payout batch #1001',
    },
    {
      source: SourceType.LEDGER,
      externalRef: 'PAY-1001',
      amountCents: 125000,
      currency: 'USD',
      bookedDate: new Date('2026-03-10T10:05:00Z'),
      description: 'AR clearing Stripe payout #1001',
    },
    {
      source: SourceType.PROCESSOR,
      externalRef: 'CH-2044',
      amountCents: 49900,
      currency: 'USD',
      bookedDate: new Date('2026-03-11T09:00:00Z'),
      description: 'Enterprise subscription renewal Acme Corp',
    },
    {
      source: SourceType.INVOICE,
      externalRef: 'INV-2044',
      amountCents: 50000,
      currency: 'USD',
      bookedDate: new Date('2026-03-11T15:00:00Z'),
      description: 'Invoice #2044 Acme Corp subscription',
    },
    {
      source: SourceType.BANK_STATEMENT,
      externalRef: 'WIRE-908',
      amountCents: 890000,
      currency: 'USD',
      bookedDate: new Date('2026-03-12T12:00:00Z'),
      description: 'Unmatched inbound wire from Unknown LLC',
    },
  ];

  for (const tx of sampleTransactions) {
    await prisma.transactionRecord.upsert({
      where: { source_externalRef: { source: tx.source, externalRef: tx.externalRef } },
      update: {},
      create: tx,
    });
  }

  console.log('ReconcileX seed complete.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
