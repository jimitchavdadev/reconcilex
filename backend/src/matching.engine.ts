export interface TxCandidate {
  id: string;
  source: 'BANK_STATEMENT' | 'PROCESSOR' | 'INVOICE' | 'LEDGER';
  externalRef: string;
  amountCents: number;
  bookedDate: Date;
}

export interface MatchPair {
  leftTxId: string;
  rightTxId: string;
  matchType: 'EXACT' | 'FUZZY';
  varianceCents: number;
}

export function matchTransactions(
  leftSide: TxCandidate[],
  rightSide: TxCandidate[],
  toleranceCents: number,
  dateWindowDays: number,
): { matches: MatchPair[]; unmatchedIds: string[] } {
  const usedRight = new Set<string>();
  const matches: MatchPair[] = [];
  const unmatchedIds: string[] = [];

  for (const left of leftSide) {
    // 1. Deterministic exact match: same externalRef & exact amount
    const exact = rightSide.find(
      (r) => !usedRight.has(r.id) && r.externalRef === left.externalRef && r.amountCents === left.amountCents,
    );
    if (exact) {
      usedRight.add(exact.id);
      matches.push({ leftTxId: left.id, rightTxId: exact.id, matchType: 'EXACT', varianceCents: 0 });
      continue;
    }

    // 2. Fuzzy match: within toleranceCents and dateWindowDays
    const fuzzy = rightSide.find((r) => {
      if (usedRight.has(r.id)) return false;
      const diffCents = Math.abs(r.amountCents - left.amountCents);
      const diffDays = Math.abs(r.bookedDate.getTime() - left.bookedDate.getTime()) / (1000 * 60 * 60 * 24);
      return diffCents <= toleranceCents && diffDays <= dateWindowDays;
    });
    if (fuzzy) {
      usedRight.add(fuzzy.id);
      matches.push({
        leftTxId: left.id,
        rightTxId: fuzzy.id,
        matchType: 'FUZZY',
        varianceCents: Math.abs(fuzzy.amountCents - left.amountCents),
      });
      continue;
    }

    unmatchedIds.push(left.id);
  }

  for (const right of rightSide) {
    if (!usedRight.has(right.id)) {
      unmatchedIds.push(right.id);
    }
  }

  return { matches, unmatchedIds };
}
