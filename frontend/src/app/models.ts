export type Role = 'ANALYST' | 'CONTROLLER' | 'ADMIN';
export type SourceType = 'BANK_STATEMENT' | 'PROCESSOR' | 'INVOICE' | 'LEDGER';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface TransactionItem {
  id: string;
  source: SourceType;
  externalRef: string;
  amountCents: number;
  currency: string;
  bookedDate: string;
  description: string;
  status: string;
}

export interface MatchItem {
  id: string;
  leftTxId: string;
  rightTxId: string;
  matchType: string;
  varianceCents: number;
  similarityScore: number;
}

export interface ExceptionItem {
  id: string;
  txId: string;
  reason: string;
  status: string;
  approvedBy?: string | null;
}

export interface RuleItem {
  id: string;
  name: string;
  toleranceCents: number;
  dateWindowDays: number;
  minSimilarity: number;
  active: boolean;
}

export interface SourceBreakdownItem {
  source: SourceType;
  count: number;
  totalCents: number;
}

export interface Overview {
  report: { totalTransactions: number; matchedCount: number; openExceptions: number; matchRatePct: number };
  sourceBreakdown: SourceBreakdownItem[];
  transactions: TransactionItem[];
  matches: MatchItem[];
  exceptions: ExceptionItem[];
  rules: RuleItem[];
}

export interface IngestItem {
  source: SourceType;
  externalRef: string;
  amountCents: number;
  currency?: string;
  bookedDate: string;
  description: string;
}
