import { computeSimilarity, matchTransactions, partitionSides, TxCandidate } from '../src/matching.engine';

describe('matching.engine', () => {
  it('matches exact, fuzzy by best variance/similarity, and isolates unmatched', () => {
    const d = new Date('2026-03-10T10:00:00Z');
    const left: TxCandidate[] = [
      { id: 'l1', source: 'BANK_STATEMENT', externalRef: 'REF-1', amountCents: 10000, bookedDate: d, description: 'Stripe payout batch' },
      { id: 'l2', source: 'PROCESSOR', externalRef: 'REF-2', amountCents: 5000, bookedDate: d, description: 'Acme Corp subscription' },
      { id: 'l3', source: 'BANK_STATEMENT', externalRef: 'REF-3', amountCents: 99900, bookedDate: d, description: 'Unknown wire transfer' },
    ];
    const right: TxCandidate[] = [
      { id: 'r1', source: 'LEDGER', externalRef: 'REF-1', amountCents: 10000, bookedDate: d, description: 'Stripe payout' },
      { id: 'r2', source: 'INVOICE', externalRef: 'INV-99', amountCents: 5250, bookedDate: d, description: 'Other vendor' },
      { id: 'r3', source: 'INVOICE', externalRef: 'INV-2', amountCents: 5100, bookedDate: d, description: 'Acme Corp renewal' },
    ];

    const res = matchTransactions(left, right, 300, 3, 0.2);
    expect(res.matches).toHaveLength(2);
    expect(res.matches[0]).toMatchObject({ leftTxId: 'l1', rightTxId: 'r1', matchType: 'EXACT', varianceCents: 0 });
    expect(res.matches[1]).toMatchObject({ leftTxId: 'l2', rightTxId: 'r3', matchType: 'FUZZY', varianceCents: 100 });
    expect(res.unmatchedIds).toEqual(expect.arrayContaining(['l3', 'r2']));
  });

  it('rejects exact matches outside date window or currency mismatch', () => {
    const left: TxCandidate[] = [
      { id: 'l1', source: 'BANK_STATEMENT', externalRef: 'REF-1', amountCents: 10000, currency: 'USD', bookedDate: new Date('2026-01-01T00:00:00Z'), description: 'Acme' },
      { id: 'l2', source: 'BANK_STATEMENT', externalRef: 'REF-2', amountCents: 10000, currency: 'EUR', bookedDate: new Date('2026-03-10T00:00:00Z'), description: 'Beta' },
    ];
    const right: TxCandidate[] = [
      { id: 'r1', source: 'LEDGER', externalRef: 'REF-1', amountCents: 10000, currency: 'USD', bookedDate: new Date('2026-03-10T00:00:00Z'), description: 'Acme' },
      { id: 'r2', source: 'LEDGER', externalRef: 'REF-2', amountCents: 10000, currency: 'USD', bookedDate: new Date('2026-03-10T00:00:00Z'), description: 'Beta' },
    ];

    const res = matchTransactions(left, right, 200, 3, 0);
    expect(res.matches).toHaveLength(0);
    expect(res.unmatchedIds).toHaveLength(4);
  });

  it('rejects fuzzy matches below minSimilarity and partitions same-side sources', () => {
    expect(computeSimilarity('Acme Corp subscription', 'Acme Corp renewal')).toBeGreaterThan(0.3);
    const d = new Date('2026-03-10T00:00:00Z');
    const items: TxCandidate[] = [
      { id: 'a1', source: 'BANK_STATEMENT', externalRef: 'B1', amountCents: 1000, bookedDate: d, description: 'Alpha' },
      { id: 'a2', source: 'PROCESSOR', externalRef: 'B1', amountCents: 1000, bookedDate: d, description: 'Alpha' },
    ];
    const { left, right } = partitionSides(items);
    expect(left).toHaveLength(1);
    expect(right).toHaveLength(1);
    expect(matchTransactions([], [], 200, 3).matches).toHaveLength(0);
  });
});
