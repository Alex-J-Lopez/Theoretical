import { tool } from 'ai';
import { z } from 'zod';

import { getCurrentMonthBudget } from './actual';
import type { BudgetData, Envelope, EnvelopeLookupResult } from './types';

/**
 * Finds an envelope by name using exact, partial, and fuzzy token matching.
 */
function findEnvelope(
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
};
