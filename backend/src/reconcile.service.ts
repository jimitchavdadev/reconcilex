import { Injectable, NotFoundException } from '@nestjs/common';
import { MatchStatus, SourceType } from '@prisma/client';
import { matchTransactions } from './matching.engine';
import { PrismaService } from './prisma.module';

@Injectable()
export class ReconcileService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview() {
    const [transactions, matches, exceptions, rules] = await Promise.all([
      this.prisma.transactionRecord.findMany({ orderBy: { createdAt: 'desc' } }),
      this.prisma.reconciliationMatch.findMany({ orderBy: { createdAt: 'desc' } }),
      this.prisma.exceptionItem.findMany({ orderBy: { createdAt: 'desc' } }),
      this.prisma.reconciliationRule.findMany({ orderBy: { createdAt: 'desc' } }),
    ]);

    const total = transactions.length;
    const matched = transactions.filter((t) => t.status === MatchStatus.MATCHED_EXACT || t.status === MatchStatus.MATCHED_FUZZY || t.status === MatchStatus.RESOLVED).length;
    const matchRatePct = total > 0 ? Math.round((matched / total) * 100) : 0;

    return {
      report: {
        totalTransactions: total,
        matchedCount: matches.length,
        openExceptions: exceptions.filter((e) => e.status === 'OPEN').length,
        matchRatePct,
      },
      transactions,
      matches,
      exceptions,
      rules,
    };
  }

  async ingest(items: Array<{ source: SourceType; externalRef: string; amountCents: number; bookedDate: string; description: string }>) {
    const created = await this.prisma.transactionRecord.createMany({
      data: items.map((i) => ({
        source: i.source,
        externalRef: i.externalRef.trim(),
        amountCents: i.amountCents,
        bookedDate: new Date(i.bookedDate),
        description: i.description.trim(),
      })),
    });
    return { ingested: created.count };
  }

  async runReconciliation() {
    const rule = (await this.prisma.reconciliationRule.findFirst({ where: { active: true } })) ?? {
      toleranceCents: 200,
      dateWindowDays: 3,
    };

    const unmatched = await this.prisma.transactionRecord.findMany({
      where: { status: MatchStatus.UNMATCHED },
    });

    const left = unmatched.filter((t) => t.source === SourceType.BANK_STATEMENT || t.source === SourceType.PROCESSOR);
    const right = unmatched.filter((t) => t.source === SourceType.LEDGER || t.source === SourceType.INVOICE);

    const { matches, unmatchedIds } = matchTransactions(left, right, rule.toleranceCents, rule.dateWindowDays);

    for (const m of matches) {
      await this.prisma.reconciliationMatch.create({ data: m });
      const status = m.matchType === 'EXACT' ? MatchStatus.MATCHED_EXACT : MatchStatus.MATCHED_FUZZY;
      await this.prisma.transactionRecord.updateMany({
        where: { id: { in: [m.leftTxId, m.rightTxId] } },
        data: { status },
      });
    }

    for (const txId of unmatchedIds) {
      await this.prisma.transactionRecord.update({
        where: { id: txId },
        data: { status: MatchStatus.EXCEPTION },
      });
      await this.prisma.exceptionItem.create({
        data: { txId, reason: 'No counterpart within tolerance & date window', status: 'OPEN' },
      });
    }

    return { matchedPairs: matches.length, exceptionsCreated: unmatchedIds.length };
  }

  async approveException(exceptionId: string, approvedBy: string) {
    const ex = await this.prisma.exceptionItem.findUnique({ where: { id: exceptionId } });
    if (!ex) throw new NotFoundException('Exception not found');
    const updated = await this.prisma.exceptionItem.update({
      where: { id: exceptionId },
      data: { status: 'APPROVED', approvedBy },
    });
    await this.prisma.transactionRecord.update({
      where: { id: ex.txId },
      data: { status: MatchStatus.RESOLVED },
    });
    return updated;
  }
}
