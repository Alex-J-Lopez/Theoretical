import { tool } from 'ai';
import { z } from 'zod';

import {
  compareEnvelopes,
  findEnvelope,
  getAccountDetail,
  getAccountsSummary,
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
  previewCoverOverspending,
  previewReallocation,
  suggestCategory,
} from './advisor-data';
import { getCurrentMonthBudget } from './actual';
import type { BudgetData, EnvelopeLookupResult } from './types';

/** Read-only tools exposed to the advisor LLM via AI SDK streamText. */
export const advisorTools = {
  getBudgetOverview: tool({
    description:
      'Get the current month budget summary and all expense envelopes with budgeted, spent, and balance amounts.',
    inputSchema: z.object({}),
    execute: async (): Promise<BudgetData> => getCurrentMonthBudget(),
  }),

  getEnvelopeStatus: tool({
    description:
      'Look up a single expense envelope by category name for the current month.',
    inputSchema: z.object({
      categoryName: z
        .string()
        .describe('The envelope or category name, e.g. Groceries'),
    }),
    execute: async ({ categoryName }): Promise<EnvelopeLookupResult> => {
      const budget = await getCurrentMonthBudget();
      return findEnvelope(budget.envelopes, categoryName);
    },
  }),

  getOverspendingSummary: tool({
    description:
      'Get all overspent envelopes and total amount over budget for the current month.',
    inputSchema: z.object({}),
    execute: async () => getOverspendingSummary(),
  }),

  getToBudgetStatus: tool({
    description:
      'Get how much money is left to budget (zero-based budgeting to-budget amount).',
    inputSchema: z.object({}),
    execute: async () => getToBudgetStatus(),
  }),

  getBudgetHealth: tool({
    description:
      'Get an overall budget health assessment with status (healthy, warning, critical) and verdict.',
    inputSchema: z.object({}),
    execute: async () => getBudgetHealth(),
  }),

  getEnvelopeProgress: tool({
    description:
      'Get spending progress (percent of budget used) for all expense envelopes.',
    inputSchema: z.object({}),
    execute: async () => getEnvelopeProgress(),
  }),

  compareEnvelopes: tool({
    description:
      'Compare two expense envelopes side by side for the current month.',
    inputSchema: z.object({
      categoryA: z.string().describe('First category name'),
      categoryB: z.string().describe('Second category name'),
    }),
    execute: async ({ categoryA, categoryB }) =>
      compareEnvelopes(categoryA, categoryB),
  }),

  getSpendingPace: tool({
    description:
      'Check if spending pace for a category is on track relative to the day of the month.',
    inputSchema: z.object({
      categoryName: z.string().describe('Category or envelope name'),
    }),
    execute: async ({ categoryName }) => getSpendingPace(categoryName),
  }),

  getTopSpendingCategories: tool({
    description:
      'Get top spending categories ranked by amount spent this month.',
    inputSchema: z.object({
      limit: z
        .number()
        .min(1)
        .max(10)
        .optional()
        .describe('Number of categories to return (default 5)'),
    }),
    execute: async ({ limit }) => getTopSpendingCategories(limit ?? 5),
  }),

  getAccounts: tool({
    description: 'Get all accounts with current balances.',
    inputSchema: z.object({}),
    execute: async () => getAccountsSummary(),
  }),

  getRecentTransactions: tool({
    description: 'Get recent transactions for the current month.',
    inputSchema: z.object({
      limit: z
        .number()
        .min(1)
        .max(30)
        .optional()
        .describe('Max transactions to return (default 15)'),
    }),
    execute: async ({ limit }) => getRecentTransactions(limit ?? 15),
  }),

  getAccountSummary: tool({
    description:
      'Get a single account with its balance and recent transactions.',
    inputSchema: z.object({
      accountName: z.string().describe('Account name or partial match'),
    }),
    execute: async ({ accountName }) => getAccountDetail(accountName),
  }),

  getCategoryTransactions: tool({
    description:
      'Get transactions for a specific expense category this month.',
    inputSchema: z.object({
      categoryName: z.string().describe('Category or envelope name'),
    }),
    execute: async ({ categoryName }) =>
      getCategoryTransactions(categoryName),
  }),

  getTopPayees: tool({
    description: 'Get top payees ranked by spending this month.',
    inputSchema: z.object({
      limit: z
        .number()
        .min(1)
        .max(10)
        .optional()
        .describe('Number of payees to return (default 5)'),
    }),
    execute: async ({ limit }) => getTopPayees(limit ?? 5),
  }),

  getSpendingBreakdown: tool({
    description:
      'Get a visual spending breakdown by category (top categories plus other).',
    inputSchema: z.object({
      limit: z
        .number()
        .min(1)
        .max(8)
        .optional()
        .describe('Number of top categories (default 5)'),
    }),
    execute: async ({ limit }) => getSpendingBreakdown(limit ?? 5),
  }),

  getIncomeVsExpenses: tool({
    description: 'Compare total income vs total expenses for the current month.',
    inputSchema: z.object({}),
    execute: async () => getIncomeVsExpenses(),
  }),

  getBudgetUtilization: tool({
    description:
      'Show how much of the total budget has been spent vs remaining.',
    inputSchema: z.object({}),
    execute: async () => getBudgetUtilization(),
  }),

  previewReallocation: tool({
    description:
      'Preview moving budget dollars from one envelope to another (read-only, does not apply changes).',
    inputSchema: z.object({
      fromCategory: z.string().describe('Source envelope name'),
      toCategory: z.string().describe('Destination envelope name'),
      amountDollars: z
        .number()
        .positive()
        .describe('Dollar amount to move (e.g. 50 for $50)'),
    }),
    execute: async ({ fromCategory, toCategory, amountDollars }) =>
      previewReallocation(fromCategory, toCategory, amountDollars),
  }),

  previewCoverOverspending: tool({
    description:
      'Preview covering an overspent envelope from to-budget (read-only, does not apply changes).',
    inputSchema: z.object({
      categoryName: z.string().describe('Overspent category name'),
    }),
    execute: async ({ categoryName }) =>
      previewCoverOverspending(categoryName),
  }),

  suggestCategory: tool({
    description:
      'Suggest a category for a payee based on past transaction history.',
    inputSchema: z.object({
      payeeName: z.string().describe('Payee or merchant name'),
    }),
    execute: async ({ payeeName }) => suggestCategory(payeeName),
  }),
};
