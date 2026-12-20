import { matchTransactions } from '../src/matching.engine';

describe('ReconcileX Matching Engine', () => {
  it('performs exact, fuzzy tolerance, and exception classification', () => {
    const left = [
      { id: 'b1', source: 'BANK_STATEMENT' as const, externalRef: 'REF-1', amountCents: 10000, bookedDate: new Date('2026-12-18') },
      { id: 'p1', source: 'PROCESSOR' as const, externalRef: 'PROC-2', amountCents: 49850, bookedDate: new Date('2026-12-19') },
      { id: 'b2', source: 'BANK_STATEMENT' as const, externalRef: 'UNKN-9', amountCents: 7700, bookedDate: new Date('2026-12-19') },
    ];
    const right = [
      { id: 'l1', source: 'LEDGER' as const, externalRef: 'REF-1', amountCents: 10000, bookedDate: new Date('2026-12-18') },
      { id: 'i1', source: 'INVOICE' as const, externalRef: 'INV-2', amountCents: 50000, bookedDate: new Date('2026-12-18') },
    ];

    const res = matchTransactions(left, right, 300, 3);
    expect(res.matches).toHaveLength(2);
    expect(res.matches[0].matchType).toBe('EXACT');
    expect(res.matches[1].matchType).toBe('FUZZY');
    expect(res.matches[1].varianceCents).toBe(150);
    expect(res.unmatchedIds).toEqual(['b2']);
  });
});
