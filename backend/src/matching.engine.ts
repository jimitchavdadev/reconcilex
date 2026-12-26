export type SourceKind = 'BANK_STATEMENT' | 'PROCESSOR' | 'INVOICE' | 'LEDGER';

export interface TxCandidate {
  id: string;
  source: SourceKind;
  externalRef: string;
  amountCents: number;
  currency?: string;
  bookedDate: Date;
  description: string;
}

export interface MatchPair {
  leftTxId: string;
  rightTxId: string;
  matchType: 'EXACT' | 'FUZZY';
  varianceCents: number;
  similarityScore: number;
}

const MS_PER_DAY = 1000 * 60 * 60 * 24;
const STOP_WORDS = new Set(['the', 'and', 'for', 'from', 'with', 'batch', 'payment', 'invoice', 'clearing']);

export function tokenizeDescription(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  return new Set(tokens);
}

export function computeSimilarity(a: string, b: string): number {
  const tokensA = tokenizeDescription(a);
  const tokensB = tokenizeDescription(b);
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection += 1;
  }
  const union = tokensA.size + tokensB.size - intersection;
  return union > 0 ? Number((intersection / union).toFixed(4)) : 0;
}

function sortDeterministic(items: TxCandidate[]): TxCandidate[] {
  return [...items].sort((a, b) => {
    const timeDiff = a.bookedDate.getTime() - b.bookedDate.getTime();
    if (timeDiff !== 0) return timeDiff;
    const refCmp = a.externalRef.localeCompare(b.externalRef);
    if (refCmp !== 0) return refCmp;
    return a.id.localeCompare(b.id);
  });
}

export function partitionSides(items: TxCandidate[]): { left: TxCandidate[]; right: TxCandidate[] } {
  const cashSide = items.filter((t) => t.source === 'BANK_STATEMENT' || t.source === 'PROCESSOR');
  const bookSide = items.filter((t) => t.source === 'INVOICE' || t.source === 'LEDGER');

  if (cashSide.length > 0 && bookSide.length > 0) {
    return { left: cashSide, right: bookSide };
  }
  if (cashSide.length > 0) {
    return {
      left: cashSide.filter((t) => t.source === 'BANK_STATEMENT'),
      right: cashSide.filter((t) => t.source === 'PROCESSOR'),
    };
  }
  return {
    left: bookSide.filter((t) => t.source === 'INVOICE'),
    right: bookSide.filter((t) => t.source === 'LEDGER'),
  };
}

export function matchTransactions(
  leftSide: TxCandidate[],
  rightSide: TxCandidate[],
  toleranceCents: number,
  dateWindowDays: number,
  minSimilarity = 0,
): { matches: MatchPair[]; unmatchedIds: string[] } {
  const leftSorted = sortDeterministic(leftSide);
  const rightSorted = sortDeterministic(rightSide);
  const usedRight = new Set<string>();
  const matches: MatchPair[] = [];
  const unmatchedIds: string[] = [];

  for (const left of leftSorted) {
    const leftCurrency = (left.currency ?? 'USD').toUpperCase();

    const exact = rightSorted.find((r) => {
      if (usedRight.has(r.id)) return false;
      const rightCurrency = (r.currency ?? 'USD').toUpperCase();
      const diffDays = Math.abs(r.bookedDate.getTime() - left.bookedDate.getTime()) / MS_PER_DAY;
      return (
        rightCurrency === leftCurrency &&
        r.externalRef === left.externalRef &&
        r.amountCents === left.amountCents &&
        diffDays <= dateWindowDays
      );
    });

    if (exact) {
      usedRight.add(exact.id);
      matches.push({
        leftTxId: left.id,
        rightTxId: exact.id,
        matchType: 'EXACT',
        varianceCents: 0,
        similarityScore: Math.max(1, computeSimilarity(left.description, exact.description)),
      });
      continue;
    }

    let bestCandidate: { right: TxCandidate; diffCents: number; diffDays: number; similarity: number } | null = null;
    for (const r of rightSorted) {
      if (usedRight.has(r.id)) continue;
      if ((r.currency ?? 'USD').toUpperCase() !== leftCurrency) continue;
      const diffCents = Math.abs(r.amountCents - left.amountCents);
      const diffDays = Math.abs(r.bookedDate.getTime() - left.bookedDate.getTime()) / MS_PER_DAY;
      if (diffCents > toleranceCents || diffDays > dateWindowDays) continue;

      const similarity = computeSimilarity(left.description, r.description);
      if (similarity < minSimilarity) continue;

      if (
        !bestCandidate ||
        diffCents < bestCandidate.diffCents ||
        (diffCents === bestCandidate.diffCents && similarity > bestCandidate.similarity) ||
        (diffCents === bestCandidate.diffCents &&
          similarity === bestCandidate.similarity &&
          diffDays < bestCandidate.diffDays)
      ) {
        bestCandidate = { right: r, diffCents, diffDays, similarity };
      }
    }

    if (bestCandidate) {
      usedRight.add(bestCandidate.right.id);
      matches.push({
        leftTxId: left.id,
        rightTxId: bestCandidate.right.id,
        matchType: 'FUZZY',
        varianceCents: bestCandidate.diffCents,
        similarityScore: bestCandidate.similarity,
      });
      continue;
    }

    unmatchedIds.push(left.id);
  }

  for (const right of rightSorted) {
    if (!usedRight.has(right.id)) {
      unmatchedIds.push(right.id);
    }
  }

  return { matches, unmatchedIds };
}
