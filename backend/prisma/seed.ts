import { PrismaClient, SourceType } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  if ((await prisma.reconciliationRule.count()) > 0) {
    console.log('ReconcileX seed skipped: records already exist.');
    return;
  }

  await prisma.reconciliationRule.create({
    data: { name: 'Default Card & Bank Settlement Rule', toleranceCents: 300, dateWindowDays: 3, active: true },
  });

  await prisma.transactionRecord.createMany({
    data: [
      { source: SourceType.BANK_STATEMENT, externalRef: 'TXN-9001', amountCents: 125000, bookedDate: new Date('2026-12-18'), description: 'Stripe Batch #41' },
      { source: SourceType.LEDGER, externalRef: 'TXN-9001', amountCents: 125000, bookedDate: new Date('2026-12-18'), description: 'AR Settlement #41' },
      { source: SourceType.PROCESSOR, externalRef: 'PROC-7712', amountCents: 49800, bookedDate: new Date('2026-12-19'), description: 'Acme Corp Payout (net fee)' },
      { source: SourceType.INVOICE, externalRef: 'INV-7712', amountCents: 50000, bookedDate: new Date('2026-12-18'), description: 'Acme Corp Invoice 7712' },
      { source: SourceType.BANK_STATEMENT, externalRef: 'TXN-UNKNOWN-88', amountCents: 8900, bookedDate: new Date('2026-12-19'), description: 'Unrecognized wire fee' },
    ],
  });

  console.log('ReconcileX seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
