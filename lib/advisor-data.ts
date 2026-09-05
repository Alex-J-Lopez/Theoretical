import * as api from '@actual-app/api';

import { ensureConnected, getBudgetForMonth } from './actual';
import { resolveMonth, shiftMonth } from './month';
import type {
  AccountDetail,
  AccountItem,
  AccountType,
  AccountsSummary,
  BudgetDigest,
  BudgetHealth,
  BudgetUtilization,
  CategorizationBatch,
  CategorizationConfidence,
  CategoryMonthChange,
  CategoryRanking,
  CategoryTransactions,
  CategorizationSuggestion,
  CoverOverspendingPreview,
  Envelope,
  EnvelopeComparison,
  EnvelopeLookupResult,
  EnvelopeProgress,
  IncomeVsExpenses,
  MonthComparison,
  MonthComparisonMetric,
  OverspendingSummary,
  PayeeLeaderboard,
  RecentTransactions,
  ReallocationPreview,
  SpendingBreakdown,
  SpendingPace,
  ToBudgetStatus,
  TransactionDetail,
  TransactionItem,
  UncategorizedTransactions,
} from './types';

type PayeeEntity = { id: string; name: string; transfer_acct?: string };
type AccountEntity = {
  id: string;
  name: string;
  offbudget?: boolean;
  closed?: boolean;
  type?: string;
  balance_current?: number | null;
};
type CategoryEntity = {
  id: string;
  name: string;
  is_income?: boolean;
  group_id?: string;
};
type ActualTransaction = {
  id: string;
  date: string;
  amount: number;
  payee?: string | null;
  imported_payee?: string | null;
  category?: string | null;
  account?: string;
  is_parent?: boolean;
  tombstone?: boolean;
  starting_balance_flag?: boolean;
  transfer_id?: string | null;
};
type TransactionLookupMaps = {
  payeeMap: Map<string, string>;
  categoryMap: Map<string, string>;
  accountMap: Map<string, string>;
  transferPayeeTargets: Map<string, string>;
  accountOffbudget: Map<string, boolean>;
};

/** Wide range so Actual returns the full ledger for an account. */
const ACCOUNT_LEDGER_START = '1970-01-01';
const ACCOUNT_LEDGER_END = '2100-12-31';

/**
 * Finds an envelope by name using exact, partial, and fuzzy token matching.
 */
export function findEnvelope(
  envelopes: Envelope[],
  categoryName: string,
): EnvelopeLookupResult {
  const query = categoryName.trim().toLowerCase();
  if (!query) {
    return {
      found: false,
      error: 'Category name is required.',
      suggestions: [],
    };
  }

  const exact = envelopes.find(
    envelope => envelope.name.toLowerCase() === query,
  );
  if (exact) {
    return { found: true, envelope: exact };
  }

  const partialMatches = envelopes.filter(envelope =>
    envelope.name.toLowerCase().includes(query),
  );
  if (partialMatches.length === 1) {
    return { found: true, envelope: partialMatches[0] };
  }
  if (partialMatches.length > 1) {
    return {
      found: false,
      error: `Multiple categories match "${categoryName}".`,
      suggestions: partialMatches.slice(0, 3).map(envelope => envelope.name),
    };
  }

  const suggestions = envelopes
    .map(envelope => {
      const name = envelope.name.toLowerCase();
      let score = 0;
      for (const token of query.split(/\s+/)) {
        if (name.includes(token)) {
          score += 1;
        }
      }
      return { name: envelope.name, score };
    })
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(item => item.name);

  return {
    found: false,
    error: `No category found matching "${categoryName}".`,
    suggestions,
  };
}

/** Returns inclusive start/end dates for a YYYY-MM month string. */
function monthDateRange(month: string) {
  const [year, m] = month.split('-').map(Number);
  const lastDay = new Date(year, m, 0).getDate();
  return {
    start: `${month}-01`,
    end: `${month}-${String(lastDay).padStart(2, '0')}`,
  };
}

/** Returns calendar metadata for spending pace calculations. */
function monthCalendar(month: string) {
  const [year, m] = month.split('-').map(Number);
  const daysInMonth = new Date(year, m, 0).getDate();
  const now = new Date();
  const isCurrentMonth =
    now.getFullYear() === year && now.getMonth() + 1 === m;
  const dayOfMonth = isCurrentMonth ? now.getDate() : daysInMonth;
  return { daysInMonth, dayOfMonth };
}

/** Resolves payee and category id maps for transaction labeling. */
async function getLookupMaps() {
  const [payees, categories] = await Promise.all([
    api.getPayees(),
    api.getCategories(),
  ]);

  const payeeMap = new Map(
    (payees as PayeeEntity[]).map(p => [p.id, p.name]),
  );
  const categoryMap = new Map(
    (categories as CategoryEntity[])
      .filter(c => 'name' in c && c.name)
      .map(c => [c.id, c.name]),
  );
  const transferPayeeTargets = new Map(
    (payees as PayeeEntity[])
      .filter(p => p.transfer_acct)
      .map(p => [p.id, p.transfer_acct!]),
  );

  return { payeeMap, categoryMap, transferPayeeTargets };
}

/** True when a transaction is an on-budget transfer that does not need a category. */
export function isNonCategorizableTransfer(
  tx: { transfer_id?: string | null; payee?: string | null },
  sourceAccount: { offbudget?: boolean },
  transferPayeeTargets: Map<string, string>,
  accountOffbudget: Map<string, boolean>,
): boolean {
  if (tx.payee) {
    const targetAccountId = transferPayeeTargets.get(tx.payee);
    if (targetAccountId) {
      const sourceOff = sourceAccount.offbudget ?? false;
      const targetOff = accountOffbudget.get(targetAccountId) ?? false;
      return !sourceOff && !targetOff;
    }
  }
  return Boolean(tx.transfer_id);
}

/** Maps a raw Actual transaction into a display detail, or null when skipped. */
function toTransactionDetail(
  tx: ActualTransaction,
  account: AccountEntity,
  maps: TransactionLookupMaps,
): TransactionDetail | null {
  if (tx.is_parent || tx.tombstone || tx.starting_balance_flag) {
    return null;
  }

  const payee =
    (tx.payee && maps.payeeMap.get(tx.payee)) ||
    tx.imported_payee ||
    'Unknown payee';

  return {
    id: tx.id,
    date: tx.date,
    payee,
    amount: tx.amount,
    categoryName: tx.category ? maps.categoryMap.get(tx.category) ?? null : null,
    accountName: maps.accountMap.get(tx.account ?? account.id) ?? 'Unknown account',
    accountId: account.id,
    payeeId: tx.payee ?? null,
    isTransfer: isNonCategorizableTransfer(
      tx,
      account,
      maps.transferPayeeTargets,
      maps.accountOffbudget,
    ),
  };
}

/** Builds payee/category/account lookup maps for transaction labeling. */
async function getTransactionLookupMaps(
  accounts: AccountEntity[],
): Promise<TransactionLookupMaps> {
  const { payeeMap, categoryMap, transferPayeeTargets } = await getLookupMaps();
  return {
    payeeMap,
    categoryMap,
    transferPayeeTargets,
    accountMap: new Map(accounts.map(a => [a.id, a.name])),
    accountOffbudget: new Map(
      accounts.map(a => [a.id, a.offbudget ?? false]),
    ),
  };
}

/** Fetches and normalizes transactions for a month across all open accounts. */
async function fetchMonthTransactionDetails(
  month: string,
): Promise<TransactionDetail[]> {
  await ensureConnected();
  const { start, end } = monthDateRange(month);
  const accounts = (await api.getAccounts()) as AccountEntity[];
  const maps = await getTransactionLookupMaps(accounts);

  const items: TransactionDetail[] = [];

  for (const account of accounts) {
    if (account.closed) {
      continue;
    }

    const txs = (await api.getTransactions(
      account.id,
      start,
      end,
    )) as ActualTransaction[];
    for (const tx of txs) {
      const detail = toTransactionDetail(tx, account, maps);
      if (detail) {
        items.push(detail);
      }
    }
  }

  return items.sort((a, b) => b.date.localeCompare(a.date));
}

/** Fetches every transaction on one account (newest first, no month cap). */
async function fetchAccountTransactionItems(
  account: AccountItem,
): Promise<TransactionItem[]> {
  await ensureConnected();
  const accounts = (await api.getAccounts()) as AccountEntity[];
  const accountEntity = accounts.find(a => a.id === account.id);
  if (!accountEntity) {
    return [];
  }

  const maps = await getTransactionLookupMaps(accounts);
  const txs = (await api.getTransactions(
    account.id,
    ACCOUNT_LEDGER_START,
    ACCOUNT_LEDGER_END,
  )) as ActualTransaction[];

  return txs
    .map(tx => toTransactionDetail(tx, accountEntity, maps))
    .filter((detail): detail is TransactionDetail => detail != null)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    .map(toTransactionItem);
}

/** Maps a transaction detail to a client-safe display item. */
function toTransactionItem(tx: TransactionDetail): TransactionItem {
  return {
    id: tx.id,
    date: tx.date,
    payee: tx.payee,
    amount: tx.amount,
    categoryName: tx.categoryName,
    accountName: tx.accountName,
    isTransfer: tx.isTransfer,
  };
}

/** Fetches transactions for display (without write-back metadata). */
async function fetchMonthTransactions(
  month: string,
): Promise<TransactionItem[]> {
  const details = await fetchMonthTransactionDetails(month);
  return details.map(toTransactionItem);
}

/** Fetches expense transactions across a lookback window for payee history. */
export async function fetchHistoricalExpenseTransactions(
  month: string,
  lookbackMonths = 6,
): Promise<TransactionDetail[]> {
  const months: string[] = [];
  let cursor = resolveMonth(month);
  for (let i = 0; i < lookbackMonths; i += 1) {
    months.push(cursor);
    cursor = shiftMonth(cursor, -1);
  }

  const batches = await Promise.all(
    months.map(m => fetchMonthTransactionDetails(m)),
  );

  const seen = new Set<string>();
  const combined: TransactionDetail[] = [];

  for (const batch of batches) {
    for (const tx of batch) {
      if (seen.has(tx.id)) {
        continue;
      }
      seen.add(tx.id);
      if (tx.amount < 0 && !tx.isTransfer) {
        combined.push(tx);
      }
    }
  }

  return combined;
}

/** Computes category suggestion confidence from historical payee transactions. */
export function computePayeeCategorySuggestion(
  payee: string,
  historicalTxs: TransactionDetail[],
): Pick<
  CategorizationSuggestion,
  'suggestedCategory' | 'confidence' | 'basedOnTransactions' | 'message'
> {
  const query = payee.trim().toLowerCase();
  const relevant = historicalTxs.filter(tx =>
    tx.payee.toLowerCase().includes(query),
  );

  if (relevant.length === 0) {
    return {
      suggestedCategory: null,
      confidence: 'none',
      basedOnTransactions: 0,
      message: `No transaction history found for "${payee}".`,
    };
  }

  const categoryCounts = new Map<string, number>();
  for (const tx of relevant) {
    if (tx.categoryName) {
      categoryCounts.set(
        tx.categoryName,
        (categoryCounts.get(tx.categoryName) ?? 0) + 1,
      );
    }
  }

  const sorted = [...categoryCounts.entries()].sort((a, b) => b[1] - a[1]);
  if (sorted.length === 0) {
    return {
      suggestedCategory: null,
      confidence: 'none',
      basedOnTransactions: relevant.length,
      message: 'No categorized transactions found for this payee.',
    };
  }

  const [topCategory, count] = sorted[0];
  const ratio = count / relevant.length;
  let confidence: CategorizationConfidence = 'low';
  if (ratio >= 0.8 && count >= 3) {
    confidence = 'high';
  } else if (ratio >= 0.5 || count >= 2) {
    confidence = 'medium';
  }

  return {
    suggestedCategory: topCategory,
    confidence,
    basedOnTransactions: count,
    message: `Based on ${count} similar transaction${count === 1 ? '' : 's'}.`,
  };
}

/** Aggregates expense transaction amounts by category for a month. */
async function aggregateSpendingByCategory(month: string) {
  await ensureConnected();
  const categories = await api.getCategories();
  const incomeNames = new Set(
    (categories as CategoryEntity[])
      .filter(c => 'group_id' in c && c.is_income && c.name)
      .map(c => c.name),
  );

  const txs = await fetchMonthTransactionDetails(month);
  const expenseTxs = txs.filter(tx => tx.amount < 0 && !tx.isTransfer);

  const byCategory = new Map<string, number>();
  for (const tx of expenseTxs) {
    const name = tx.categoryName ?? 'Uncategorized';
    if (incomeNames.has(name)) {
      continue;
    }
    byCategory.set(name, (byCategory.get(name) ?? 0) + Math.abs(tx.amount));
  }

  const totalSpent = [...byCategory.values()].reduce((sum, n) => sum + n, 0);
  const sorted = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);

  return { totalSpent, byCategory: sorted };
}

/** Summarizes overspent envelopes for a budget month. */
export async function getOverspendingSummary(
  month?: string,
): Promise<OverspendingSummary> {
  const budget = await getBudgetForMonth(month);
  const overspent = budget.envelopes.filter(envelope => envelope.balance < 0);
  const totalOver = overspent.reduce(
    (sum, envelope) => sum + Math.abs(envelope.balance),
    0,
  );

  return {
    month: budget.month,
    count: overspent.length,
    totalOver,
    envelopes: overspent.sort((a, b) => a.balance - b.balance),
  };
}

/** Returns how much is left to budget (zero-based budgeting status). */
export async function getToBudgetStatus(month?: string): Promise<ToBudgetStatus> {
  const budget = await getBudgetForMonth(month);
  return {
    month: budget.month,
    toBudget: budget.summary.toBudget,
    isZeroBased: budget.summary.toBudget === 0,
  };
}

/** Computes a simple budget health score from overspending and to-budget. */
export async function getBudgetHealth(month?: string): Promise<BudgetHealth> {
  const budget = await getBudgetForMonth(month);
  const overspent = budget.envelopes.filter(envelope => envelope.balance < 0);
  const percentEnvelopesOver =
    budget.envelopes.length > 0
      ? (overspent.length / budget.envelopes.length) * 100
      : 0;

  let status: BudgetHealth['status'] = 'healthy';
  let verdict = 'Your budget looks healthy this month.';

  if (overspent.length >= 3 || percentEnvelopesOver >= 25) {
    status = 'critical';
    verdict = 'Several envelopes are overspent — review spending soon.';
  } else if (overspent.length > 0 || budget.summary.toBudget < 0) {
    status = 'warning';
    verdict = 'A few areas need attention this month.';
  }

  return {
    month: budget.month,
    status,
    verdict,
    overspentCount: overspent.length,
    percentEnvelopesOver: Math.round(percentEnvelopesOver),
    toBudget: budget.summary.toBudget,
  };
}

/** Returns progress percentages for all expense envelopes. */
export async function getEnvelopeProgress(
  month?: string,
): Promise<EnvelopeProgress> {
  const budget = await getBudgetForMonth(month);

  return {
    month: budget.month,
    envelopes: budget.envelopes.map(envelope => ({
      id: envelope.id,
      name: envelope.name,
      budgeted: envelope.budgeted,
      spent: envelope.spent,
      percentUsed:
        envelope.budgeted > 0
          ? Math.min(100, Math.round((envelope.spent / envelope.budgeted) * 100))
          : envelope.spent > 0
            ? 100
            : 0,
    })),
  };
}

/** Compares two envelopes side by side for a budget month. */
export async function compareEnvelopes(
  categoryA: string,
  categoryB: string,
  month?: string,
): Promise<EnvelopeComparison | { error: string; suggestions: string[] }> {
  const budget = await getBudgetForMonth(month);
  const resultA = findEnvelope(budget.envelopes, categoryA);
  const resultB = findEnvelope(budget.envelopes, categoryB);

  if (!resultA.found) {
    return { error: resultA.error, suggestions: resultA.suggestions };
  }
  if (!resultB.found) {
    return { error: resultB.error, suggestions: resultB.suggestions };
  }

  return {
    month: budget.month,
    envelopeA: resultA.envelope,
    envelopeB: resultB.envelope,
  };
}

/** Calculates whether spending pace is on track for a category. */
export async function getSpendingPace(
  categoryName: string,
  month?: string,
): Promise<SpendingPace | EnvelopeLookupResult> {
  const budget = await getBudgetForMonth(month);
  const lookup = findEnvelope(budget.envelopes, categoryName);
  if (!lookup.found) {
    return lookup;
  }

  const { daysInMonth, dayOfMonth } = monthCalendar(budget.month);
  const percentThroughMonth = Math.round((dayOfMonth / daysInMonth) * 100);
  const percentOfBudgetUsed =
    lookup.envelope.budgeted > 0
      ? Math.round((lookup.envelope.spent / lookup.envelope.budgeted) * 100)
      : 0;
  const onTrack = percentOfBudgetUsed <= percentThroughMonth + 10;

  return {
    month: budget.month,
    envelope: lookup.envelope,
    dayOfMonth,
    daysInMonth,
    percentThroughMonth,
    percentOfBudgetUsed,
    onTrack,
  };
}

/** Ranks expense categories by amount spent in a month (from transactions). */
export async function getTopSpendingCategories(
  limit = 5,
  month?: string,
): Promise<CategoryRanking> {
  const resolvedMonth = resolveMonth(month);
  const { totalSpent, byCategory } =
    await aggregateSpendingByCategory(resolvedMonth);
  const top = byCategory.slice(0, limit);

  return {
    month: resolvedMonth,
    totalSpent,
    categories: top.map(([name, spent], index) => ({
      rank: index + 1,
      name,
      spent,
      percentOfTotal:
        totalSpent > 0 ? Math.round((spent / totalSpent) * 100) : 0,
    })),
  };
}

/** Narrows Actual account type strings to the known AccountType union. */
function isAccountType(value: string | undefined): value is AccountType {
  return (
    value === 'checking' ||
    value === 'savings' ||
    value === 'credit' ||
    value === 'investment' ||
    value === 'mortgage' ||
    value === 'debt' ||
    value === 'other'
  );
}

/** Returns all accounts with current balances. */
export async function getAccountsSummary(): Promise<AccountsSummary> {
  await ensureConnected();
  const accounts = (await api.getAccounts()) as AccountEntity[];
  const open = accounts.filter(a => !a.closed);

  const withBalances: AccountItem[] = await Promise.all(
    open.map(async account => {
      const item: AccountItem = {
        id: account.id,
        name: account.name,
        balance: await api.getAccountBalance(account.id),
        offbudget: account.offbudget,
      };
      if (isAccountType(account.type)) {
        item.type = account.type;
      }
      if (
        typeof account.balance_current === 'number' &&
        Number.isFinite(account.balance_current)
      ) {
        item.balanceCurrent = account.balance_current;
      }
      return item;
    }),
  );

  const netWorth = withBalances.reduce((sum, a) => sum + a.balance, 0);
  const totalBalance = withBalances
    .filter(a => !a.offbudget)
    .reduce((sum, a) => sum + a.balance, 0);
  const cash = withBalances
    .filter(a => a.balance > 0)
    .reduce((sum, a) => sum + a.balance, 0);
  const debt = withBalances
    .filter(a => a.balance < 0)
    .reduce((sum, a) => sum + Math.abs(a.balance), 0);

  return { accounts: withBalances, netWorth, totalBalance, cash, debt };
}

/** Returns recent transactions for a budget month. */
export async function getRecentTransactions(
  limit = 15,
  month?: string,
): Promise<RecentTransactions> {
  const resolvedMonth = resolveMonth(month);
  const transactions = (await fetchMonthTransactions(resolvedMonth)).slice(
    0,
    limit,
  );
  return { month: resolvedMonth, transactions };
}

/** Loads recent month transactions for a known account. */
async function loadAccountMonthDetail(
  account: AccountItem,
  month?: string,
): Promise<AccountDetail> {
  const resolvedMonth = resolveMonth(month);
  const transactions = (await fetchMonthTransactionDetails(resolvedMonth))
    .filter(tx => tx.accountId === account.id)
    .slice(0, 20)
    .map(toTransactionItem);

  return { account, transactions, month: resolvedMonth };
}

/** Returns a single account with its recent transactions for a budget month. */
export async function getAccountDetail(
  accountName: string,
  month?: string,
): Promise<AccountDetail | { error: string }> {
  const { accounts } = await getAccountsSummary();
  const query = accountName.trim().toLowerCase();
  const matches = accounts.filter(a =>
    a.name.toLowerCase().includes(query),
  );

  if (matches.length === 0) {
    return { error: `No account found matching "${accountName}".` };
  }
  if (matches.length > 1) {
    return {
      error: `Multiple accounts match "${accountName}": ${matches.map(a => a.name).join(', ')}`,
    };
  }

  return loadAccountMonthDetail(matches[0], month);
}

/** Returns a single account by id with its full transaction history. */
export async function getAccountDetailById(
  accountId: string,
): Promise<AccountDetail | { error: string }> {
  const { accounts } = await getAccountsSummary();
  const account = accounts.find(a => a.id === accountId);

  if (!account) {
    return { error: `No account found with id "${accountId}".` };
  }

  const transactions = await fetchAccountTransactionItems(account);
  return { account, transactions };
}

/** Returns transactions for a specific expense category in a budget month. */
export async function getCategoryTransactions(
  categoryName: string,
  month?: string,
): Promise<CategoryTransactions | EnvelopeLookupResult> {
  const budget = await getBudgetForMonth(month);
  const lookup = findEnvelope(budget.envelopes, categoryName);
  if (!lookup.found) {
    return lookup;
  }

  const all = await fetchMonthTransactions(budget.month);
  const transactions = all.filter(
    tx => tx.categoryName === lookup.envelope.name,
  );

  return { envelope: lookup.envelope, transactions: transactions.slice(0, 20) };
}

/** Ranks payees by total spending in a budget month. */
export async function getTopPayees(
  limit = 5,
  month?: string,
): Promise<PayeeLeaderboard> {
  const resolvedMonth = resolveMonth(month);
  const txs = await fetchMonthTransactionDetails(resolvedMonth);
  const expenseTxs = txs.filter(tx => tx.amount < 0 && !tx.isTransfer);

  const byPayee = new Map<string, { spent: number; count: number }>();
  for (const tx of expenseTxs) {
    const existing = byPayee.get(tx.payee) ?? { spent: 0, count: 0 };
    existing.spent += Math.abs(tx.amount);
    existing.count += 1;
    byPayee.set(tx.payee, existing);
  }

  const sorted = [...byPayee.entries()]
    .sort((a, b) => b[1].spent - a[1].spent)
    .slice(0, limit);

  return {
    month: resolvedMonth,
    payees: sorted.map(([payee, data], index) => ({
      rank: index + 1,
      payee,
      spent: data.spent,
      transactionCount: data.count,
    })),
  };
}

/** Returns a spending breakdown by category (top segments + other). */
export async function getSpendingBreakdown(
  limit = 5,
  month?: string,
): Promise<SpendingBreakdown> {
  const resolvedMonth = resolveMonth(month);
  const { totalSpent, byCategory } =
    await aggregateSpendingByCategory(resolvedMonth);

  if (totalSpent === 0) {
    return { month: resolvedMonth, totalSpent: 0, segments: [] };
  }

  const top = byCategory.slice(0, limit);
  const topSpentSum = top.reduce((sum, [, spent]) => sum + spent, 0);

  const segments = top.map(([name, spent]) => ({
    name,
    spent,
    percent: Math.round((spent / totalSpent) * 100),
  }));

  const otherSpent = totalSpent - topSpentSum;
  if (otherSpent > 0) {
    segments.push({
      name: 'Other',
      spent: otherSpent,
      percent: Math.round((otherSpent / totalSpent) * 100),
    });
  }

  return { month: resolvedMonth, totalSpent, segments };
}

/** Compares total income vs expenses for a budget month. */
export async function getIncomeVsExpenses(
  month?: string,
): Promise<IncomeVsExpenses> {
  const budget = await getBudgetForMonth(month);
  const expenses = budget.summary.totalSpent;

  return {
    month: budget.month,
    income: budget.summary.totalIncome,
    expenses,
    net: budget.summary.totalIncome - expenses,
  };
}

/** Shows how much of the budget has been spent vs remaining. */
export async function getBudgetUtilization(
  month?: string,
): Promise<BudgetUtilization> {
  const budget = await getBudgetForMonth(month);
  const { totalBudgeted, totalSpent } = budget.summary;
  const remaining = totalBudgeted - totalSpent;

  return {
    month: budget.month,
    budgeted: totalBudgeted,
    spent: totalSpent,
    remaining,
    percentSpent:
      totalBudgeted > 0
        ? Math.min(100, Math.round((totalSpent / totalBudgeted) * 100))
        : 0,
  };
}

/** Dry-run preview of moving budget between two envelopes. */
export async function previewReallocation(
  fromCategory: string,
  toCategory: string,
  amountDollars: number,
  month?: string,
): Promise<ReallocationPreview | { error: string; suggestions?: string[] }> {
  const budget = await getBudgetForMonth(month);
  const fromResult = findEnvelope(budget.envelopes, fromCategory);
  const toResult = findEnvelope(budget.envelopes, toCategory);

  if (!fromResult.found) {
    return { error: fromResult.error, suggestions: fromResult.suggestions };
  }
  if (!toResult.found) {
    return { error: toResult.error, suggestions: toResult.suggestions };
  }

  const amount = Math.round(amountDollars * 100);
  if (amount <= 0) {
    return { error: 'Amount must be greater than zero.' };
  }

  const from = fromResult.envelope;
  const to = toResult.envelope;

  return {
    month: budget.month,
    fromEnvelope: from,
    toEnvelope: to,
    amount,
    fromAfter: {
      budgeted: from.budgeted - amount,
      balance: from.balance - amount,
    },
    toAfter: {
      budgeted: to.budgeted + amount,
      balance: to.balance + amount,
    },
  };
}

/** Dry-run preview of covering an overspent envelope from to-budget. */
export async function previewCoverOverspending(
  categoryName: string,
  month?: string,
): Promise<CoverOverspendingPreview | EnvelopeLookupResult> {
  const budget = await getBudgetForMonth(month);
  const lookup = findEnvelope(budget.envelopes, categoryName);
  if (!lookup.found) {
    return lookup;
  }

  const amountNeeded =
    lookup.envelope.balance < 0 ? Math.abs(lookup.envelope.balance) : 0;
  const toBudget = budget.summary.toBudget;

  return {
    month: budget.month,
    envelope: lookup.envelope,
    amountNeeded,
    toBudget,
    canCover: amountNeeded > 0 && toBudget >= amountNeeded,
    toBudgetAfter: toBudget - amountNeeded,
  };
}

/** Suggests a category for a payee via history + LLM review graph. */
export async function suggestCategory(
  payeeName: string,
): Promise<CategorizationSuggestion> {
  const { suggestCategoryWithGraph } = await import('./categorization-graph');
  return suggestCategoryWithGraph(payeeName);
}

/** Returns uncategorized expense transaction IDs for a budget month. */
export async function getUncategorizedTransactionIds(
  month?: string,
): Promise<string[]> {
  const resolvedMonth = resolveMonth(month);
  const all = await fetchMonthTransactionDetails(resolvedMonth);
  return all
    .filter(tx => !tx.categoryName && tx.amount < 0 && !tx.isTransfer)
    .map(tx => tx.id);
}

/** Returns uncategorized expense transactions for a budget month. */
export async function getUncategorizedTransactions(
  month?: string,
  limit = 20,
): Promise<UncategorizedTransactions> {
  const resolvedMonth = resolveMonth(month);
  const all = await fetchMonthTransactionDetails(resolvedMonth);
  const uncategorized = all.filter(
    tx => !tx.categoryName && tx.amount < 0 && !tx.isTransfer,
  );

  return {
    month: resolvedMonth,
    transactions: uncategorized.slice(0, limit),
    count: uncategorized.length,
  };
}

/**
 * Proposes categories for uncategorized transactions via the history→LLM review graph.
 */
export async function proposeCategorizations(
  month?: string,
  limit = 15,
): Promise<CategorizationBatch> {
  const { runCategorizationGraph } = await import('./categorization-graph');
  return runCategorizationGraph(month, limit);
}

/** Builds a comparison metric between two numeric values. */
function comparisonMetric(valueA: number, valueB: number): MonthComparisonMetric {
  return { valueA, valueB, delta: valueA - valueB };
}

/** Computes percent change from B to A, or null when B is zero. */
function percentChange(valueA: number, valueB: number): number | null {
  if (valueB === 0) {
    return valueA > 0 ? null : 0;
  }
  return Math.round(((valueA - valueB) / valueB) * 100);
}

/**
 * Compares budget metrics between two months.
 * Defaults to `month` vs the prior month when `compareToMonth` is omitted.
 */
export async function compareMonths(
  month?: string,
  compareToMonth?: string,
): Promise<MonthComparison> {
  const monthA = resolveMonth(month);
  const monthB = compareToMonth
    ? resolveMonth(compareToMonth)
    : shiftMonth(monthA, -1);

  const [budgetA, budgetB] = await Promise.all([
    getBudgetForMonth(monthA),
    getBudgetForMonth(monthB),
  ]);

  const envelopesA = new Map(budgetA.envelopes.map(envelope => [envelope.name, envelope]));
  const envelopesB = new Map(budgetB.envelopes.map(envelope => [envelope.name, envelope]));
  const allNames = new Set([...envelopesA.keys(), ...envelopesB.keys()]);

  const changes: CategoryMonthChange[] = [];
  for (const name of allNames) {
    const spentA = envelopesA.get(name)?.spent ?? 0;
    const spentB = envelopesB.get(name)?.spent ?? 0;
    if (spentA === 0 && spentB === 0) {
      continue;
    }

    changes.push({
      name,
      spentA,
      spentB,
      delta: spentA - spentB,
      percentChange: percentChange(spentA, spentB),
    });
  }

  changes.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  const incomeA = budgetA.summary.totalIncome;
  const incomeB = budgetB.summary.totalIncome;
  const spentA = budgetA.summary.totalSpent;
  const spentB = budgetB.summary.totalSpent;

  return {
    monthA,
    monthB,
    totalSpent: comparisonMetric(spentA, spentB),
    totalIncome: comparisonMetric(incomeA, incomeB),
    totalBudgeted: comparisonMetric(
      budgetA.summary.totalBudgeted,
      budgetB.summary.totalBudgeted,
    ),
    net: comparisonMetric(incomeA - spentA, incomeB - spentB),
    topChanges: changes.filter(change => change.delta !== 0).slice(0, 6),
  };
}

/** Returns a composite month-at-a-glance digest for the advisor. */
export async function getBudgetDigest(month?: string): Promise<BudgetDigest> {
  const resolvedMonth = resolveMonth(month);

  const [health, overspending, toBudget, topCategories, incomeVsExpenses] =
    await Promise.all([
      getBudgetHealth(resolvedMonth),
      getOverspendingSummary(resolvedMonth),
      getToBudgetStatus(resolvedMonth),
      getTopSpendingCategories(3, resolvedMonth),
      getIncomeVsExpenses(resolvedMonth),
    ]);

  return {
    month: resolvedMonth,
    health,
    overspending: {
      count: overspending.count,
      totalOver: overspending.totalOver,
      topEnvelopes: overspending.envelopes.slice(0, 3).map(envelope => ({
        id: envelope.id,
        name: envelope.name,
        balance: envelope.balance,
      })),
    },
    toBudget,
    topCategories: topCategories.categories,
    incomeVsExpenses,
  };
}
