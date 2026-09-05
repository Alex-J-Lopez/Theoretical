/**
 * Shared budget and advisor types used by API routes and UI components.
 *
 * Money convention: unless a field name ends in `Dollars` (tool inputs only),
 * all monetary numbers from Actual are **integer cents** (e.g. $12.34 → 1234).
 * Convert with `toAmount` / `formatMoney` before display; LLMs must ÷100 in prose.
 */

/** Integer cents. */
export type Cents = number;

export type Envelope = {
  id: string;
  name: string;
  groupId: string;
  groupName: string;
  budgeted: Cents;
  spent: Cents;
  balance: Cents;
};

export type BudgetSummary = {
  toBudget: Cents;
  totalBudgeted: Cents;
  totalSpent: Cents;
  totalBalance: Cents;
  totalIncome: Cents;
};

export type BudgetData = {
  month: string;
  summary: BudgetSummary;
  envelopes: Envelope[];
};

export type EnvelopeLookupResult =
  | { found: true; envelope: Envelope }
  | { found: false; error: string; suggestions: string[] };

export type OverspendingSummary = {
  month: string;
  count: number;
  totalOver: Cents;
  envelopes: Envelope[];
};

export type ToBudgetStatus = {
  month: string;
  toBudget: Cents;
  isZeroBased: boolean;
};

export type BudgetHealthStatus = 'healthy' | 'warning' | 'critical';

export type BudgetHealth = {
  month: string;
  status: BudgetHealthStatus;
  verdict: string;
  overspentCount: number;
  percentEnvelopesOver: number;
  toBudget: Cents;
};

export type EnvelopeProgressItem = {
  id: string;
  name: string;
  budgeted: Cents;
  spent: Cents;
  percentUsed: number;
};

export type EnvelopeProgress = {
  month: string;
  envelopes: EnvelopeProgressItem[];
};

export type EnvelopeComparison = {
  month: string;
  envelopeA: Envelope;
  envelopeB: Envelope;
};

export type SpendingPace = {
  month: string;
  envelope: Envelope;
  dayOfMonth: number;
  daysInMonth: number;
  percentThroughMonth: number;
  percentOfBudgetUsed: number;
  onTrack: boolean;
};

export type CategoryRankingItem = {
  rank: number;
  name: string;
  spent: Cents;
  percentOfTotal: number;
};

export type CategoryRanking = {
  month: string;
  totalSpent: Cents;
  categories: CategoryRankingItem[];
};

/** Actual account type strings (informational; does not change behavior). */
export type AccountType =
  | 'checking'
  | 'savings'
  | 'credit'
  | 'investment'
  | 'mortgage'
  | 'debt'
  | 'other';

export type AccountItem = {
  id: string;
  name: string;
  /** Ledger balance from Actual. Integer cents. */
  balance: Cents;
  offbudget?: boolean;
  /** Account type from Actual, when set. */
  type?: AccountType;
  /**
   * Bank-sync / manually reported balance from Actual (`balance_current`).
   * Integer cents when present; omitted when Actual has null.
   */
  balanceCurrent?: Cents;
};

export type AccountsSummary = {
  accounts: AccountItem[];
  /** Sum of all open account balances (includes off-budget). Integer cents. */
  netWorth: Cents;
  /** Sum of on-budget account balances only. Integer cents. */
  totalBalance: Cents;
  /** Sum of positive account balances. Integer cents. */
  cash: Cents;
  /** Sum of negative account balances as a positive amount owed. Integer cents. */
  debt: Cents;
};

export type TransactionItem = {
  id: string;
  date: string;
  payee: string;
  /** Integer cents (negative for expenses). */
  amount: Cents;
  categoryName: string | null;
  accountName: string;
  /** On-budget transfer — shown as "Transfer" instead of uncategorized. */
  isTransfer?: boolean;
};

/** Transaction with account metadata needed for categorization write-back. */
export type TransactionDetail = TransactionItem & {
  accountId: string;
  payeeId: string | null;
  isTransfer: boolean;
};

export type UncategorizedTransactions = {
  month: string;
  transactions: TransactionDetail[];
  count: number;
};

export type CategorizationProposalSource = 'history' | 'llm';

export type CategorizationLlmDecision = 'keep' | 'override' | 'none';

export type TransactionCategorizationProposal = {
  transactionId: string;
  accountId: string;
  accountName: string;
  payee: string;
  /** Integer cents. */
  amount: Cents;
  date: string;
  suggestedCategoryId: string | null;
  suggestedCategoryName: string | null;
  confidence: CategorizationConfidence;
  basedOnTransactions: number;
  needsUserInput: boolean;
  rationale: string;
  /** Whether the final suggestion came from payee history or the LLM. */
  source: CategorizationProposalSource;
  /** LLM review decision for this proposal. */
  decision: CategorizationLlmDecision;
  /** History category when the LLM overrode it (for UI transparency). */
  historyWas: string | null;
};

/** Request body for reject → LLM re-review. */
export type CategorizationSuggestRequest = {
  transactionId: string;
  accountId: string;
  accountName: string;
  payee: string;
  /** Integer cents. */
  amount: Cents;
  date: string;
  excludeCategories: string[];
  historySuggestion?: {
    suggestedCategoryName: string | null;
    confidence: CategorizationConfidence;
    basedOnTransactions: number;
    rationale: string;
  };
};

export type CategorizationBatch = {
  month: string;
  proposals: TransactionCategorizationProposal[];
  summary: {
    total: number;
    highConfidence: number;
    needsInput: number;
  };
};

export type CategorizationApplyItem = {
  transactionId: string;
  categoryId: string;
};

export type CategorizationApplyResult = {
  applied: number;
  failed: Array<{ transactionId: string; error: string }>;
};

export type CategorizationNotificationStatus = {
  pending: boolean;
  count: number;
  month: string;
  transactionIds: string[];
};

export type RecentTransactions = {
  month: string;
  transactions: TransactionItem[];
};

export type AccountDetail = {
  account: AccountItem;
  transactions: TransactionItem[];
  /** Budget month when transactions are month-scoped (`YYYY-MM`). Omitted for full history. */
  month?: string;
};

export type CategoryTransactions = {
  envelope: Envelope;
  transactions: TransactionItem[];
};

export type PayeeRankingItem = {
  rank: number;
  payee: string;
  spent: Cents;
  transactionCount: number;
};

export type PayeeLeaderboard = {
  month: string;
  payees: PayeeRankingItem[];
};

export type SpendingBreakdownSegment = {
  name: string;
  spent: Cents;
  percent: number;
};

export type SpendingBreakdown = {
  month: string;
  totalSpent: Cents;
  segments: SpendingBreakdownSegment[];
};

export type IncomeVsExpenses = {
  month: string;
  income: Cents;
  expenses: Cents;
  net: Cents;
};

export type BudgetUtilization = {
  month: string;
  budgeted: Cents;
  spent: Cents;
  remaining: Cents;
  percentSpent: number;
};

export type ReallocationPreview = {
  month: string;
  fromEnvelope: Envelope;
  toEnvelope: Envelope;
  /** Integer cents moved (converted from amountDollars input). */
  amount: Cents;
  fromAfter: { budgeted: Cents; balance: Cents };
  toAfter: { budgeted: Cents; balance: Cents };
};

export type CoverOverspendingPreview = {
  month: string;
  envelope: Envelope;
  amountNeeded: Cents;
  toBudget: Cents;
  canCover: boolean;
  toBudgetAfter: Cents;
};

export type CategorizationConfidence = 'high' | 'medium' | 'low' | 'none';

export type CategorizationSuggestion = {
  payee: string;
  suggestedCategory: string | null;
  confidence: CategorizationConfidence;
  basedOnTransactions: number;
  message: string;
};

export type MonthComparisonMetric = {
  valueA: Cents;
  valueB: Cents;
  delta: Cents;
};

export type CategoryMonthChange = {
  name: string;
  spentA: Cents;
  spentB: Cents;
  delta: Cents;
  percentChange: number | null;
};

export type MonthComparison = {
  monthA: string;
  monthB: string;
  totalSpent: MonthComparisonMetric;
  totalIncome: MonthComparisonMetric;
  totalBudgeted: MonthComparisonMetric;
  net: MonthComparisonMetric;
  topChanges: CategoryMonthChange[];
};

export type BudgetDigest = {
  month: string;
  health: BudgetHealth;
  overspending: {
    count: number;
    totalOver: Cents;
    topEnvelopes: Pick<Envelope, 'id' | 'name' | 'balance'>[];
  };
  toBudget: ToBudgetStatus;
  topCategories: CategoryRankingItem[];
  incomeVsExpenses: IncomeVsExpenses;
};

/** Installment loan or revolving credit — stored in Theoretical, not Actual. */
export type DebtKind = 'installment' | 'revolving';

/** User-provided terms for an off-budget debt account. */
export type DebtProfile = {
  accountId: string;
  accountName: string;
  kind: DebtKind;
  aprPercent: number;
  plannedPaymentCents: Cents;
  paymentCategoryId: string;
  paymentCategoryName: string;
  /** Optional remaining months (installment); unused by the payoff engine. */
  remainingTermMonths?: number;
  updatedAt: string;
};

export type DebtProfilesFile = {
  version: 1;
  profiles: Record<string, DebtProfile>;
};

export type DebtProfileProposal = {
  accountId: string;
  accountName: string;
  kind: DebtKind;
  aprPercent: number;
  plannedPaymentCents: Cents;
  paymentCategoryId: string;
  paymentCategoryName: string;
  remainingTermMonths?: number;
  currentBalanceCents: Cents;
  assumptions: string[];
};

export type DebtProfileStatus = {
  accountId: string;
  accountName: string;
  balanceCents: Cents;
  complete: boolean;
  missingFields: string[];
  profile: DebtProfile | null;
};

export type DebtProfilesSummary = {
  debts: DebtProfileStatus[];
};

export type DebtPayoffChartPoint = {
  /** Calendar month YYYY-MM for this point. */
  month: string;
  monthOffset: number;
  baselineBalanceCents: Cents;
  withExtraBalanceCents: Cents;
};

export type ExtraDebtPaymentPreview = {
  accountId: string;
  accountName: string;
  kind: DebtKind;
  currentBalanceCents: Cents;
  plannedPaymentCents: Cents;
  extraPaymentCents: Cents;
  baseline: {
    months: number;
    totalInterestCents: Cents;
    payoffImpossible: boolean;
  };
  withExtra: {
    months: number;
    totalInterestCents: Cents;
    payoffImpossible: boolean;
  };
  monthsSaved: number | null;
  interestSavedCents: Cents | null;
  /** Aligned balance series for before/after chart (empty if either path impossible). */
  chartPoints: DebtPayoffChartPoint[];
  assumptions: string[];
};

export type DebtStrategyRow = {
  strategy: 'current' | 'avalanche' | 'snowball';
  monthsToDebtFree: number;
  totalInterestCents: Cents;
  order: Array<{ id: string; name: string }>;
  payoffImpossible: boolean;
};

export type DebtStrategyComparison = {
  extraPaymentCents: Cents;
  strategies: DebtStrategyRow[];
  assumptions: string[];
};

export type DebtProfileNeededError = {
  error: string;
  needsProfile: true;
  accountName?: string;
  missingFields?: string[];
};

export type BudgetApplyResult = {
  ok: true;
  month: string;
  message: string;
  fromBudgeted?: Cents;
  toBudgeted?: Cents;
  amountApplied?: Cents;
  toBudgetAfter?: Cents;
  plannedPaymentBumped?: boolean;
};

/** Column mapping for CSV import (Actual-compatible field names). */
export type CsvFieldMapping = {
  date: string | null;
  amount: string | null;
  payee: string | null;
  notes: string | null;
  inOut: string | null;
  category: string | null;
  outflow: string | null;
  inflow: string | null;
};

/** Saved / effective CSV import options for one Actual account. */
export type CsvImportPrefs = {
  accountId: string;
  delimiter: string;
  hasHeaderRow: boolean;
  skipStartLines: number;
  skipEndLines: number;
  inOutMode: boolean;
  outValue: string;
  flipAmount: boolean;
  parseDateFormat: string | null;
  mappings: CsvFieldMapping | null;
};

/** One preview row shown in the CSV import modal. */
export type CsvImportPreviewRow = {
  date: string | null;
  amountCents: Cents | null;
  payeeName: string | null;
  notes: string | null;
  error?: string;
};

export type CsvImportPreviewResult = {
  columns: string[];
  rows: CsvImportPreviewRow[];
  importableCount: number;
  errorCount: number;
  dryRun: {
    added: string[];
    updated: string[];
    errors: Array<{ message: string }>;
  };
};

export type CsvImportApplyResult = {
  added: string[];
  updated: string[];
  errors: Array<{ message: string }>;
  importedCount: number;
  /** Set when transactions were written but the follow-up Actual sync failed. */
  syncWarning?: string;
};
