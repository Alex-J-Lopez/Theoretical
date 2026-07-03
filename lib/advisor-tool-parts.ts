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
  'previewReallocation',
  'previewCoverOverspending',
  'suggestCategory',
] as const;

/** Returns true if a message part type is an advisor tool UI part. */
export function isAdvisorToolPart(type: string): boolean {
  if (!type.startsWith('tool-')) {
    return false;
  }
  const name = type.replace(/^tool-/, '');
  return (advisorToolNames as readonly string[]).includes(name);
}
