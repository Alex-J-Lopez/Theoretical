/** Advisor tool names — kept client-safe (no server imports). */
export const advisorToolNames = [
  'getBudgetOverview',
  'getEnvelopeStatus',
  'getOverspendingSummary',
  'getToBudgetStatus',
  'getBudgetHealth',
  'getEnvelopeProgress',
  'compareEnvelopes',
  'getSpendingPace',
  'getTopSpendingCategories',
  'getAccounts',
  'getRecentTransactions',
  'getAccountSummary',
  'getCategoryTransactions',
  'getTopPayees',
  'getSpendingBreakdown',
  'getIncomeVsExpenses',
  'getBudgetUtilization',
  'compareMonths',
  'getBudgetDigest',
  'previewReallocation',
  'previewCoverOverspending',
  'suggestCategory',
  'getUncategorizedTransactions',
  'proposeCategorizations',
  'applyCategorizations',
  'getDebtProfiles',
  'proposeDebtProfile',
  'previewExtraDebtPayment',
  'compareDebtStrategies',
] as const;

export type AdvisorToolName = (typeof advisorToolNames)[number];

/** Returns true if a message part type is an advisor tool UI part. */
export function isAdvisorToolPart(type: string): boolean {
  return type.startsWith('tool-');
}
