import { tool } from 'ai';
import { z } from 'zod';

import {
  compareEnvelopes,
  compareMonths,
  findEnvelope,
  getAccountDetail,
  getAccountsSummary,
  getBudgetDigest,
  getBudgetHealth,
  getBudgetUtilization,
  getCategoryTransactions,
  getEnvelopeProgress,
  getIncomeVsExpenses,
  getOverspendingSummary,
  getRecentTransactions,
  getSpendingBreakdown,
  getSpendingPace,
  getToBudgetStatus,
  getTopPayees,
  getTopSpendingCategories,
  getUncategorizedTransactions,
  previewCoverOverspending,
  previewReallocation,
  proposeCategorizations,
  suggestCategory,
} from './advisor-data';
import { getBudgetForMonth } from './actual';
import {
  compareDebtStrategies,
  getDebtProfilesSummary,
  previewExtraDebtPayment,
  proposeDebtProfile,
} from './debt-advisor';
import { applyCategorizations } from './transactions';
import type {
  BudgetData,
  CategorizationApplyResult,
  CategorizationBatch,
  EnvelopeLookupResult,
  UncategorizedTransactions,
} from './types';

/** Appended to tool descriptions so the LLM converts money before speaking. */
const CENTS =
  ' Money fields in the result are integer cents (not dollars) — divide by 100 before stating any amount (e.g. 296432 → $2,964.32).';

const monthField = {
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional()
    .describe(
      'Budget month as YYYY-MM (e.g. 2025-03 for March 2025). Omit for the current month.',
    ),
};

const compareToMonthField = {
  compareToMonth: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional()
    .describe(
      'Second month as YYYY-MM to compare against. Defaults to the month before `month`.',
    ),
};

/** Read-only tools exposed to the advisor LLM via AI SDK streamText. */
export const advisorTools = {
  getBudgetOverview: tool({
    description:
      'Get a budget month summary and all expense envelopes with budgeted, spent, and balance amounts.' +
      CENTS,
    inputSchema: z.object({ ...monthField }),
    execute: async ({ month }): Promise<BudgetData> => getBudgetForMonth(month),
  }),

  getEnvelopeStatus: tool({
    description:
      'Look up a single expense envelope by category name for a budget month.' +
      CENTS,
    inputSchema: z.object({
      categoryName: z
        .string()
        .describe('The envelope or category name, e.g. Groceries'),
      ...monthField,
    }),
    execute: async ({ categoryName, month }): Promise<EnvelopeLookupResult> => {
      const budget = await getBudgetForMonth(month);
      return findEnvelope(budget.envelopes, categoryName);
    },
  }),

  getOverspendingSummary: tool({
    description:
      'Get all overspent envelopes and total amount over budget for a budget month.' +
      CENTS,
    inputSchema: z.object({ ...monthField }),
    execute: async ({ month }) => getOverspendingSummary(month),
  }),

  getToBudgetStatus: tool({
    description:
      'Get how much money is left to budget (zero-based budgeting to-budget amount) for a budget month.' +
      CENTS,
    inputSchema: z.object({ ...monthField }),
    execute: async ({ month }) => getToBudgetStatus(month),
  }),

  getBudgetHealth: tool({
    description:
      'Get an overall budget health assessment with status (healthy, warning, critical) and verdict for a budget month.' +
      CENTS,
    inputSchema: z.object({ ...monthField }),
    execute: async ({ month }) => getBudgetHealth(month),
  }),

  getEnvelopeProgress: tool({
    description:
      'Get spending progress (percent of budget used) for all expense envelopes in a budget month.' +
      CENTS,
    inputSchema: z.object({ ...monthField }),
    execute: async ({ month }) => getEnvelopeProgress(month),
  }),

  compareEnvelopes: tool({
    description:
      'Compare two expense envelopes side by side for a budget month.' + CENTS,
    inputSchema: z.object({
      categoryA: z.string().describe('First category name'),
      categoryB: z.string().describe('Second category name'),
      ...monthField,
    }),
    execute: async ({ categoryA, categoryB, month }) =>
      compareEnvelopes(categoryA, categoryB, month),
  }),

  getSpendingPace: tool({
    description:
      'Check if spending pace for a category is on track relative to the day of the month.' +
      CENTS,
    inputSchema: z.object({
      categoryName: z.string().describe('Category or envelope name'),
      ...monthField,
    }),
    execute: async ({ categoryName, month }) =>
      getSpendingPace(categoryName, month),
  }),

  getTopSpendingCategories: tool({
    description:
      'Get top spending categories ranked by amount spent in a budget month.' +
      CENTS,
    inputSchema: z.object({
      limit: z
        .number()
        .min(1)
        .max(10)
        .optional()
        .describe('Number of categories to return (default 5)'),
      ...monthField,
    }),
    execute: async ({ limit, month }) =>
      getTopSpendingCategories(limit ?? 5, month),
  }),

  getAccounts: tool({
    description:
      'Get all accounts with current balances, plus net worth (all accounts), total balance (on-budget only), cash, and debt.' +
      CENTS,
    inputSchema: z.object({}),
    execute: async () => getAccountsSummary(),
  }),

  getRecentTransactions: tool({
    description: 'Get recent transactions for a budget month.' + CENTS,
    inputSchema: z.object({
      limit: z
        .number()
        .min(1)
        .max(30)
        .optional()
        .describe('Max transactions to return (default 15)'),
      ...monthField,
    }),
    execute: async ({ limit, month }) => getRecentTransactions(limit ?? 15, month),
  }),

  getAccountSummary: tool({
    description:
      'Get a single account with its balance and recent transactions for a budget month.' +
      CENTS,
    inputSchema: z.object({
      accountName: z.string().describe('Account name or partial match'),
      ...monthField,
    }),
    execute: async ({ accountName, month }) => getAccountDetail(accountName, month),
  }),

  getCategoryTransactions: tool({
    description:
      'Get transactions for a specific expense category in a budget month.' +
      CENTS,
    inputSchema: z.object({
      categoryName: z.string().describe('Category or envelope name'),
      ...monthField,
    }),
    execute: async ({ categoryName, month }) =>
      getCategoryTransactions(categoryName, month),
  }),

  getTopPayees: tool({
    description: 'Get top payees ranked by spending in a budget month.' + CENTS,
    inputSchema: z.object({
      limit: z
        .number()
        .min(1)
        .max(10)
        .optional()
        .describe('Number of payees to return (default 5)'),
      ...monthField,
    }),
    execute: async ({ limit, month }) => getTopPayees(limit ?? 5, month),
  }),

  getSpendingBreakdown: tool({
    description:
      'Get a visual spending breakdown by category (top categories plus other) for a budget month.' +
      CENTS,
    inputSchema: z.object({
      limit: z
        .number()
        .min(1)
        .max(8)
        .optional()
        .describe('Number of top categories (default 5)'),
      ...monthField,
    }),
    execute: async ({ limit, month }) => getSpendingBreakdown(limit ?? 5, month),
  }),

  getIncomeVsExpenses: tool({
    description:
      'Compare total income vs total expenses for a budget month.' + CENTS,
    inputSchema: z.object({ ...monthField }),
    execute: async ({ month }) => getIncomeVsExpenses(month),
  }),

  getBudgetUtilization: tool({
    description:
      'Show how much of the total budget has been spent vs remaining for a budget month.' +
      CENTS,
    inputSchema: z.object({ ...monthField }),
    execute: async ({ month }) => getBudgetUtilization(month),
  }),

  compareMonths: tool({
    description:
      'Compare spending, income, and category changes between two budget months. Defaults to the selected month vs the prior month.' +
      CENTS,
    inputSchema: z.object({ ...monthField, ...compareToMonthField }),
    execute: async ({ month, compareToMonth }) =>
      compareMonths(month, compareToMonth),
  }),

  getBudgetDigest: tool({
    description:
      'Get a month-at-a-glance digest with health, overspending, to-budget, top categories, and income vs expenses. Best for "how am I doing?" questions.' +
      CENTS,
    inputSchema: z.object({ ...monthField }),
    execute: async ({ month }) => getBudgetDigest(month),
  }),

  previewReallocation: tool({
    description:
      'Preview moving budget dollars from one envelope to another (read-only, does not apply changes). Input amountDollars is in dollars; all money fields in the result are integer cents — divide by 100 before stating amounts.',
    inputSchema: z.object({
      fromCategory: z.string().describe('Source envelope name'),
      toCategory: z.string().describe('Destination envelope name'),
      amountDollars: z
        .number()
        .positive()
        .describe(
          'Amount to move in dollars (not cents), e.g. 50 for $50. Do not pass cents here.',
        ),
      ...monthField,
    }),
    execute: async ({ fromCategory, toCategory, amountDollars, month }) =>
      previewReallocation(fromCategory, toCategory, amountDollars, month),
  }),

  previewCoverOverspending: tool({
    description:
      'Preview covering an overspent envelope from to-budget (read-only, does not apply changes).' +
      CENTS,
    inputSchema: z.object({
      categoryName: z.string().describe('Overspent category name'),
      ...monthField,
    }),
    execute: async ({ categoryName, month }) =>
      previewCoverOverspending(categoryName, month),
  }),

  suggestCategory: tool({
    description:
      'Suggest a category for a payee using past transaction history plus LLM review.',
    inputSchema: z.object({
      payeeName: z.string().describe('Payee or merchant name'),
    }),
    execute: async ({ payeeName }) => suggestCategory(payeeName),
  }),

  getUncategorizedTransactions: tool({
    description:
      'List uncategorized expense transactions for a budget month. Use when starting categorization or when the user asks about uncategorized transactions.' +
      CENTS,
    inputSchema: z.object({
      limit: z
        .number()
        .min(1)
        .max(30)
        .optional()
        .describe('Max transactions to return (default 20)'),
      ...monthField,
    }),
    execute: async ({ limit, month }): Promise<UncategorizedTransactions> =>
      getUncategorizedTransactions(month, limit ?? 20),
  }),

  proposeCategorizations: tool({
    description:
      'Propose categories for uncategorized transactions. Runs payee-history matching then LLM review (keep/override/none) on every proposal. Renders a review card where the user can confirm or reject each suggestion. Call this after getUncategorizedTransactions when helping categorize transactions.' +
      CENTS,
    inputSchema: z.object({
      limit: z
        .number()
        .min(1)
        .max(20)
        .optional()
        .describe('Max proposals to return (default 15)'),
      ...monthField,
    }),
    execute: async ({ limit, month }): Promise<CategorizationBatch> =>
      proposeCategorizations(month, limit ?? 15),
  }),

  applyCategorizations: tool({
    description:
      'Apply approved category assignments to transactions. Only call after the user explicitly confirms categorizations in chat or via the review UI — never apply without confirmation.',
    inputSchema: z.object({
      items: z
        .array(
          z.object({
            transactionId: z.string().describe('Transaction ID to categorize'),
            categoryId: z.string().describe('Category UUID to assign'),
          }),
        )
        .min(1)
        .describe('Approved categorizations to apply'),
    }),
    execute: async ({ items }): Promise<CategorizationApplyResult> =>
      applyCategorizations(items),
  }),

  getDebtProfiles: tool({
    description:
      'List off-budget debt accounts (negative balances) and whether each has a complete Theoretical debt profile (APR, planned payment, payment envelope). Use before payoff advice.' +
      CENTS,
    inputSchema: z.object({}),
    execute: async () => getDebtProfilesSummary(),
  }),

  proposeDebtProfile: tool({
    description:
      'Draft a debt profile for an off-budget debt account (kind, APR, planned monthly payment, payment envelope). Renders a confirm card — does not save until the user confirms. For revolving debts, payoff math assumes no new charges.' +
      CENTS,
    inputSchema: z.object({
      accountName: z
        .string()
        .describe('Off-budget debt account name (e.g. Car Loan)'),
      kind: z
        .enum(['installment', 'revolving'])
        .describe('installment loan or revolving credit'),
      aprPercent: z
        .number()
        .min(0)
        .describe('Annual percentage rate, e.g. 6.9 for 6.9%'),
      plannedPaymentDollars: z
        .number()
        .positive()
        .describe(
          'Planned monthly payment in dollars (not cents), e.g. 300 for $300',
        ),
      paymentCategoryName: z
        .string()
        .describe('On-budget envelope used for payments'),
      remainingTermMonths: z
        .number()
        .int()
        .positive()
        .optional()
        .describe('Optional remaining months on an installment loan'),
    }),
    execute: async ({
      accountName,
      kind,
      aprPercent,
      plannedPaymentDollars,
      paymentCategoryName,
      remainingTermMonths,
    }) =>
      proposeDebtProfile({
        accountName,
        kind,
        aprPercent,
        plannedPaymentDollars,
        paymentCategoryName,
        remainingTermMonths,
      }),
  }),

  previewExtraDebtPayment: tool({
    description:
      'Preview how adding extra monthly dollars to one debt changes months and interest vs the stored planned payment. Requires a saved debt profile. Revolving debts assume no new charges. Envelope funding changes use previewReallocation (user confirms apply in UI).' +
      CENTS,
    inputSchema: z.object({
      accountName: z.string().describe('Debt account name'),
      extraPaymentDollars: z
        .number()
        .min(0)
        .describe(
          'Extra monthly payment in dollars on top of planned payment, e.g. 100 for $100',
        ),
    }),
    execute: async ({ accountName, extraPaymentDollars }) =>
      previewExtraDebtPayment(accountName, extraPaymentDollars),
  }),

  compareDebtStrategies: tool({
    description:
      'Compare current payments vs avalanche (highest APR first) vs snowball (lowest balance first) with a shared monthly extra payment across all complete debt profiles. Revolving debts assume no new charges.' +
      CENTS,
    inputSchema: z.object({
      extraPaymentDollars: z
        .number()
        .min(0)
        .describe(
          'Shared extra monthly dollars applied to the focus debt, e.g. 200 for $200',
        ),
    }),
    execute: async ({ extraPaymentDollars }) =>
      compareDebtStrategies(extraPaymentDollars),
  }),
};
