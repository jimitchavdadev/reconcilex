import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ExceptionStatus, MatchStatus, MatchType, SourceType } from '@prisma/client';
import { matchTransactions, partitionSides } from './matching.engine';
import { PrismaService } from './prisma.module';
import { CreateRuleDto, TxInputDto } from './reconcile.dto';

@Injectable()
export class ReconcileService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(limit = 50, offset = 0) {
    const [transactions, totalTransactions, matches, matchedCount, exceptions, openExceptions, rules, grouped] =
      await Promise.all([
        this.prisma.transactionRecord.findMany({ orderBy: { createdAt: 'desc' }, take: limit, skip: offset }),
        this.prisma.transactionRecord.count(),
        this.prisma.reconciliationMatch.findMany({ orderBy: { createdAt: 'desc' }, take: limit, skip: offset }),
        this.prisma.reconciliationMatch.count(),
        this.prisma.exceptionItem.findMany({ orderBy: { createdAt: 'desc' }, take: limit, skip: offset }),
        this.prisma.exceptionItem.count({ where: { status: ExceptionStatus.OPEN } }),
        this.prisma.reconciliationRule.findMany({ orderBy: { createdAt: 'desc' } }),
        this.prisma.transactionRecord.groupBy({
          by: ['source'],
          _count: { _all: true },
          _sum: { amountCents: true },
        }),
      ]);

    const matchedTxCount = await this.prisma.transactionRecord.count({
      where: {
        status: { in: [MatchStatus.MATCHED_EXACT, MatchStatus.MATCHED_FUZZY, MatchStatus.RESOLVED] },
      },
    });

    const matchRatePct = totalTransactions > 0 ? Math.round((matchedTxCount / totalTransactions) * 100) : 0;
    const sourceBreakdown = Object.values(SourceType).map((source) => {
      const entry = grouped.find((g) => g.source === source);
      return {
        source,
        count: entry?._count._all ?? 0,
        totalCents: entry?._sum.amountCents ?? 0,
      };
    });

    return {
      report: { totalTransactions, matchedCount, openExceptions, matchRatePct },
      pagination: { limit, offset, totalTransactions },
      sourceBreakdown,
      transactions,
      matches,
      exceptions,
      rules,
    };
  }

  async ingest(items: TxInputDto[]) {
    const created = await this.prisma.transactionRecord.createMany({
      data: items.map((i) => ({
        source: i.source,
        externalRef: i.externalRef.trim(),
        amountCents: i.amountCents,
        currency: (i.currency ?? 'USD').toUpperCase(),
        bookedDate: new Date(i.bookedDate),
        description: i.description.trim(),
      })),
      skipDuplicates: true,
    });
    return { ingested: created.count, skipped: items.length - created.count };
  }

  async runReconciliation() {
    return this.prisma.$transaction(async (tx) => {
      const rule = (await tx.reconciliationRule.findFirst({
        where: { active: true },
        orderBy: { createdAt: 'desc' },
      })) ?? { toleranceCents: 200, dateWindowDays: 3, minSimilarity: 0.3 };

      const unmatched = await tx.transactionRecord.findMany({
        where: { status: MatchStatus.UNMATCHED },
        orderBy: [{ bookedDate: 'asc' }, { id: 'asc' }],
      });
      if (unmatched.length === 0) {
        return { matchedPairs: 0, exceptionsCreated: 0 };
      }

      const { left, right } = partitionSides(unmatched);
      const { matches, unmatchedIds } = matchTransactions(
        left,
        right,
        rule.toleranceCents,
        rule.dateWindowDays,
        rule.minSimilarity,
      );

      let matchedPairs = 0;
      for (const m of matches) {
        const status = m.matchType === 'EXACT' ? MatchStatus.MATCHED_EXACT : MatchStatus.MATCHED_FUZZY;
        const claimed = await tx.transactionRecord.updateMany({
          where: { id: { in: [m.leftTxId, m.rightTxId] }, status: MatchStatus.UNMATCHED },
          data: { status },
        });
        if (claimed.count !== 2) continue;

        await tx.reconciliationMatch.create({
          data: {
            leftTxId: m.leftTxId,
            rightTxId: m.rightTxId,
            matchType: m.matchType === 'EXACT' ? MatchType.EXACT : MatchType.FUZZY,
            varianceCents: m.varianceCents,
            similarityScore: m.similarityScore,
          },
        });
        matchedPairs += 1;
      }

      let exceptionsCreated = 0;
      for (const txId of unmatchedIds) {
        const updated = await tx.transactionRecord.updateMany({
          where: { id: txId, status: MatchStatus.UNMATCHED },
          data: { status: MatchStatus.EXCEPTION },
        });
        if (updated.count !== 1) continue;

        await tx.exceptionItem.upsert({
          where: { txId },
          update: {},
          create: {
            txId,
            reason: 'No counterpart within tolerance, date window & similarity threshold',
            status: ExceptionStatus.OPEN,
          },
        });
        exceptionsCreated += 1;
      }

      return { matchedPairs, exceptionsCreated };
    });
  }

  async approveException(exceptionId: string, approver: { id: string; email: string }) {
    return this.prisma.$transaction(async (tx) => {
      const ex = await tx.exceptionItem.findUnique({ where: { id: exceptionId } });
      if (!ex) throw new NotFoundException('Exception not found');
      if (ex.status !== ExceptionStatus.OPEN) {
        throw new ConflictException(`Exception is already ${ex.status}`);
      }

      const updated = await tx.exceptionItem.update({
        where: { id: exceptionId },
        data: {
          status: ExceptionStatus.APPROVED,
          approvedBy: approver.email,
          approvedById: approver.id,
          approvedAt: new Date(),
        },
      });
      await tx.transactionRecord.update({
        where: { id: ex.txId },
        data: { status: MatchStatus.RESOLVED },
      });
      return updated;
    });
  }

  listRules() {
    return this.prisma.reconciliationRule.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async createRule(dto: CreateRuleDto) {
    return this.prisma.$transaction(async (tx) => {
      const shouldActivate = dto.active ?? true;
      if (shouldActivate) {
        await tx.reconciliationRule.updateMany({ where: { active: true }, data: { active: false } });
      }
      return tx.reconciliationRule.create({
        data: {
          name: dto.name.trim(),
          toleranceCents: dto.toleranceCents,
          dateWindowDays: dto.dateWindowDays,
          minSimilarity: dto.minSimilarity ?? 0.3,
          active: shouldActivate,
        },
      });
    });
  }

  async activateRule(id: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.reconciliationRule.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Rule not found');
      await tx.reconciliationRule.updateMany({ where: { active: true }, data: { active: false } });
      return tx.reconciliationRule.update({ where: { id }, data: { active: true } });
    });
  }
}
