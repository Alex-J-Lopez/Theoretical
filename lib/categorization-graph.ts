import * as api from '@actual-app/api';

import { ensureConnected } from './actual';
import {
  computePayeeCategorySuggestion,
  fetchHistoricalExpenseTransactions,
  getUncategorizedTransactions,
} from './advisor-data';
import { resolveKeepOutcome } from './categorization-confidence';
import {
  matchExpenseCategory,
  reviewCategoryWithLlm,
  type LlmReviewDecision,
} from './categorization-llm';
import { monthFromDate, resolveMonth } from './month';
import type {
  CategorizationBatch,
  CategorizationConfidence,
  CategorizationSuggestion,
  TransactionCategorizationProposal,
  TransactionDetail,
} from './types';

type CategoryEntity = {
  id: string;
  name: string;
  is_income?: boolean;
};

type HistorySuggestion = {
  suggestedCategoryName: string | null;
  confidence: CategorizationConfidence;
  basedOnTransactions: number;
  rationale: string;
};

type CategorizationTxState = {
  transactionId: string;
  accountId: string;
  accountName: string;
  payee: string;
  amount: number;
  date: string;
  expenseCategories: string[];
  categoryIdByName: Map<string, string>;
  excludeCategories: string[];
  history: HistorySuggestion;
  llm: {
    decision: LlmReviewDecision;
    categoryName: string | null;
    rationale: string;
    fallback?: boolean;
  } | null;
  final: TransactionCategorizationProposal | null;
};

export type SuggestCategoryRerunInput = {
  transactionId: string;
  accountId: string;
  accountName: string;
  payee: string;
  amount: number;
  date: string;
  excludeCategories: string[];
  historySuggestion?: HistorySuggestion;
};

const LLM_CONCURRENCY = 3;

/**
 * Runs async work over items with a fixed concurrency limit.
 * Preserves input order in the returned array.
 */
async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  /** Claims the next index and runs the worker until the queue is empty. */
  async function runWorker() {
    while (nextIndex < items.length) {
      const current = nextIndex;
      nextIndex += 1;
      results[current] = await worker(items[current]);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => runWorker(),
  );
  await Promise.all(workers);
  return results;
}

/**
 * Loads non-income Actual categories as a name list plus name→id map for write-back.
 */
async function loadExpenseCategoryMap(): Promise<{
  expenseCategories: string[];
  categoryIdByName: Map<string, string>;
}> {
  await ensureConnected();
  const categories = (await api.getCategories()) as CategoryEntity[];
  const expense = categories.filter(c => c.name && !c.is_income);
  const categoryIdByName = new Map(expense.map(c => [c.name, c.id]));
  return {
    expenseCategories: expense.map(c => c.name),
    categoryIdByName,
  };
}

/**
 * History node: payee substring match over lookback txs → confidence-scored suggestion.
 */
function historyPropose(
  payee: string,
  historical: TransactionDetail[],
): HistorySuggestion {
  const suggestion = computePayeeCategorySuggestion(payee, historical);
  return {
    suggestedCategoryName: suggestion.suggestedCategory,
    confidence: suggestion.confidence,
    basedOnTransactions: suggestion.basedOnTransactions,
    rationale: suggestion.message,
  };
}

/**
 * Maps an LLM keep|override|none decision onto the final review-card proposal
 * (category ids, confidence, source, and needsUserInput).
 */
function resolveFinal(
  state: Omit<CategorizationTxState, 'final'> & {
    llm: NonNullable<CategorizationTxState['llm']>;
  },
): TransactionCategorizationProposal {
  const historyName = matchExpenseCategory(
    state.history.suggestedCategoryName,
    state.expenseCategories,
  );
  const historyId = historyName
    ? (state.categoryIdByName.get(historyName) ?? null)
    : null;

  const base = {
    transactionId: state.transactionId,
    accountId: state.accountId,
    accountName: state.accountName,
    payee: state.payee,
    amount: state.amount,
    date: state.date,
    basedOnTransactions: state.history.basedOnTransactions,
    decision: state.llm.decision,
  } satisfies Partial<TransactionCategorizationProposal>;

  if (state.llm.decision === 'keep' && historyName && historyId) {
    const { confidence, needsUserInput } = resolveKeepOutcome(
      state.history.confidence,
      { fallback: state.llm.fallback },
    );

    return {
      ...base,
      suggestedCategoryId: historyId,
      suggestedCategoryName: historyName,
      confidence,
      source: 'history',
      historyWas: null,
      needsUserInput,
      rationale: state.llm.rationale || state.history.rationale,
    };
  }

  if (state.llm.decision === 'override' && state.llm.categoryName) {
    const overrideName = matchExpenseCategory(
      state.llm.categoryName,
      state.expenseCategories,
    );
    const overrideId = overrideName
      ? (state.categoryIdByName.get(overrideName) ?? null)
      : null;

    if (overrideName && overrideId) {
      return {
        ...base,
        suggestedCategoryId: overrideId,
        suggestedCategoryName: overrideName,
        confidence: 'medium',
        source: 'llm',
        historyWas: historyName,
        needsUserInput: false,
        rationale: state.llm.rationale,
      };
    }
  }

  return {
    ...base,
    suggestedCategoryId: null,
    suggestedCategoryName: null,
    confidence: 'none',
    source: 'llm',
    historyWas: historyName,
    needsUserInput: true,
    rationale: state.llm.rationale || 'No reliable category suggestion.',
    decision: 'none',
  };
}

/**
 * Per-transaction graph path: historyPropose → llmReview → resolveFinal.
 */
async function runTxPipeline(
  tx: TransactionDetail,
  expenseCategories: string[],
  categoryIdByName: Map<string, string>,
  historical: TransactionDetail[],
  excludeCategories: string[] = [],
): Promise<TransactionCategorizationProposal> {
  const history = historyPropose(tx.payee, historical);
  const llm = await reviewCategoryWithLlm({
    payee: tx.payee,
    amount: tx.amount,
    date: tx.date,
    accountName: tx.accountName,
    expenseCategories,
    historySuggestion: history,
    excludeCategories,
  });

  return resolveFinal({
    transactionId: tx.id,
    accountId: tx.accountId,
    accountName: tx.accountName,
    payee: tx.payee,
    amount: tx.amount,
    date: tx.date,
    expenseCategories,
    categoryIdByName,
    excludeCategories,
    history,
    llm,
  });
}

/**
 * Runs the full categorization graph for a budget month:
 * load uncategorized txs → history+LLM review (bounded concurrency) → aggregate.
 */
export async function runCategorizationGraph(
  month?: string,
  limit = 15,
): Promise<CategorizationBatch> {
  const resolvedMonth = resolveMonth(month);
  const { transactions, count } = await getUncategorizedTransactions(
    resolvedMonth,
    limit,
  );

  if (transactions.length === 0) {
    return {
      month: resolvedMonth,
      proposals: [],
      summary: { total: 0, highConfidence: 0, needsInput: 0 },
    };
  }

  const [{ expenseCategories, categoryIdByName }, historical] =
    await Promise.all([
      loadExpenseCategoryMap(),
      fetchHistoricalExpenseTransactions(resolvedMonth),
    ]);

  const proposals = await mapWithConcurrency(
    transactions,
    LLM_CONCURRENCY,
    tx =>
      runTxPipeline(tx, expenseCategories, categoryIdByName, historical),
  );

  return aggregateBatch(resolvedMonth, count, proposals);
}

/**
 * Re-enters the LLM review node for one rejected proposal.
 * Excluded category names are barred from keep/override results.
 * History lookback is anchored to the transaction date's month.
 */
export async function rerunLlmReview(
  input: SuggestCategoryRerunInput,
): Promise<TransactionCategorizationProposal> {
  const month = monthFromDate(input.date);
  const [{ expenseCategories, categoryIdByName }, historical] =
    await Promise.all([
      loadExpenseCategoryMap(),
      fetchHistoricalExpenseTransactions(month),
    ]);

  const history =
    input.historySuggestion ?? historyPropose(input.payee, historical);

  const llm = await reviewCategoryWithLlm({
    payee: input.payee,
    amount: input.amount,
    date: input.date,
    accountName: input.accountName,
    expenseCategories,
    historySuggestion: history,
    excludeCategories: input.excludeCategories,
  });

  return resolveFinal({
    transactionId: input.transactionId,
    accountId: input.accountId,
    accountName: input.accountName,
    payee: input.payee,
    amount: input.amount,
    date: input.date,
    expenseCategories,
    categoryIdByName,
    excludeCategories: input.excludeCategories,
    history,
    llm,
  });
}

/**
 * Payee-only suggest path (history then LLM review) for the suggestCategory tool.
 * Returns a CategorizationSuggestion without transaction write-back ids.
 */
export async function suggestCategoryWithGraph(
  payeeName: string,
): Promise<CategorizationSuggestion> {
  const month = resolveMonth();
  const [{ expenseCategories }, historical] = await Promise.all([
    loadExpenseCategoryMap(),
    fetchHistoricalExpenseTransactions(month),
  ]);

  const history = historyPropose(payeeName, historical);
  const llm = await reviewCategoryWithLlm({
    payee: payeeName,
    amount: 0,
    date: month,
    accountName: 'Unknown account',
    expenseCategories,
    historySuggestion: history,
  });

  if (llm.decision === 'keep' && history.suggestedCategoryName) {
    const { confidence } = resolveKeepOutcome(history.confidence, {
      fallback: llm.fallback,
    });
    return {
      payee: payeeName,
      suggestedCategory: history.suggestedCategoryName,
      confidence,
      basedOnTransactions: history.basedOnTransactions,
      message: llm.rationale || history.rationale,
    };
  }

  if (llm.decision === 'override' && llm.categoryName) {
    const matched = matchExpenseCategory(llm.categoryName, expenseCategories);
    if (matched) {
      return {
        payee: payeeName,
        suggestedCategory: matched,
        confidence: 'medium',
        basedOnTransactions: history.basedOnTransactions,
        message: llm.rationale,
      };
    }
  }

  return {
    payee: payeeName,
    suggestedCategory: null,
    confidence: 'none',
    basedOnTransactions: history.basedOnTransactions,
    message: llm.rationale || 'No reliable category suggestion.',
  };
}

/**
 * Builds CategorizationBatch summary counts (history-high vs needs-input).
 */
function aggregateBatch(
  month: string,
  total: number,
  proposals: TransactionCategorizationProposal[],
): CategorizationBatch {
  const highConfidence = proposals.filter(
    p =>
      p.source === 'history' &&
      p.confidence === 'high' &&
      p.suggestedCategoryId,
  ).length;
  const needsInput = proposals.filter(p => p.needsUserInput).length;

  return {
    month,
    proposals,
    summary: {
      total,
      highConfidence,
      needsInput,
    },
  };
}
