import { generateText, Output } from 'ai';
import { z } from 'zod';

import { getLemonadeModel } from './lemonade';
import { formatMoney } from './money';
import type { CategorizationConfidence } from './types';

export type LlmReviewDecision = 'keep' | 'override' | 'none';

export type LlmCategoryReviewInput = {
  payee: string;
  amount: number;
  date: string;
  accountName: string;
  expenseCategories: string[];
  historySuggestion: {
    suggestedCategoryName: string | null;
    confidence: CategorizationConfidence;
    basedOnTransactions: number;
    rationale: string;
  };
  excludeCategories?: string[];
};

export type LlmCategoryReviewResult = {
  decision: LlmReviewDecision;
  categoryName: string | null;
  rationale: string;
  /** True when Lemonade failed and the result is an unverified fallback. */
  fallback?: boolean;
};

const reviewSchema = z.object({
  decision: z.enum(['keep', 'override', 'none']),
  categoryName: z.string().nullable(),
  rationale: z.string(),
});

/** Resolves a category name against the allowed list (case-insensitive). */
export function matchExpenseCategory(
  name: string | null | undefined,
  expenseCategories: string[],
): string | null {
  if (!name?.trim()) {
    return null;
  }
  const query = name.trim().toLowerCase();
  return (
    expenseCategories.find(category => category.toLowerCase() === query) ?? null
  );
}

/**
 * Asks Lemonade to keep, override, or decline a history-based category proposal.
 * Always returns a validated decision against the expense category list.
 */
export async function reviewCategoryWithLlm(
  input: LlmCategoryReviewInput,
): Promise<LlmCategoryReviewResult> {
  const exclude = (input.excludeCategories ?? []).filter(Boolean);
  const excludeSet = new Set(exclude.map(name => name.toLowerCase()));
  const historyName = input.historySuggestion.suggestedCategoryName;
  const historyAllowed =
    historyName &&
    matchExpenseCategory(historyName, input.expenseCategories) &&
    !excludeSet.has(historyName.toLowerCase())
      ? historyName
      : null;

  const available = input.expenseCategories.filter(
    name => !excludeSet.has(name.toLowerCase()),
  );

  if (available.length === 0) {
    return {
      decision: 'none',
      categoryName: null,
      rationale: 'No remaining expense categories to suggest.',
    };
  }

  try {
    const { output } = await generateText({
      model: getLemonadeModel(),
      output: Output.object({ schema: reviewSchema }),
      system: `You categorize bank transactions for an envelope budget.
Rules:
- Choose only from the provided expense category list.
- decision "keep": accept the history proposal (only when it is listed and not excluded).
- decision "override": propose a different categoryName from the list that fits better.
- decision "none": neither history nor an alternative is trustworthy.
- Prefer keep when the history proposal is plausible.
- Never invent category names.
- categoryName must be null when decision is none; for keep use the history category; for override use the new category.`,
      prompt: [
        `Payee: ${input.payee}`,
        `Amount: ${formatMoney(input.amount)} (expense)`,
        `Date: ${input.date}`,
        `Account: ${input.accountName}`,
        `History proposal: ${historyAllowed ?? '(none)'}`,
        `History confidence: ${input.historySuggestion.confidence}`,
        `History evidence: ${input.historySuggestion.rationale} (${input.historySuggestion.basedOnTransactions} matching txs)`,
        exclude.length > 0
          ? `Excluded categories (do not use): ${exclude.join(', ')}`
          : 'Excluded categories: (none)',
        `Expense categories:\n${available.map(name => `- ${name}`).join('\n')}`,
      ].join('\n'),
    });

    if (!output) {
      return fallbackReview(historyAllowed);
    }

    return normalizeReview(output, available, historyAllowed);
  } catch {
    return fallbackReview(historyAllowed);
  }
}

/**
 * Coerces a raw model object into a valid decision against the allowed list.
 * Downgrades invalid keep/override attempts to override/keep/none as appropriate.
 */
function normalizeReview(
  raw: z.infer<typeof reviewSchema>,
  available: string[],
  historyAllowed: string | null,
): LlmCategoryReviewResult {
  const rationale = raw.rationale.trim() || 'LLM category review.';

  if (raw.decision === 'keep') {
    if (historyAllowed) {
      return {
        decision: 'keep',
        categoryName: historyAllowed,
        rationale,
      };
    }
    const overrideName = matchExpenseCategory(raw.categoryName, available);
    if (overrideName) {
      return {
        decision: 'override',
        categoryName: overrideName,
        rationale,
      };
    }
    return {
      decision: 'none',
      categoryName: null,
      rationale: rationale || 'History proposal unavailable.',
    };
  }

  if (raw.decision === 'override') {
    const overrideName = matchExpenseCategory(raw.categoryName, available);
    if (overrideName) {
      if (
        historyAllowed &&
        overrideName.toLowerCase() === historyAllowed.toLowerCase()
      ) {
        return {
          decision: 'keep',
          categoryName: historyAllowed,
          rationale,
        };
      }
      return {
        decision: 'override',
        categoryName: overrideName,
        rationale,
      };
    }
    if (historyAllowed) {
      return {
        decision: 'keep',
        categoryName: historyAllowed,
        rationale: `${rationale} (invalid override; kept history)`,
      };
    }
    return {
      decision: 'none',
      categoryName: null,
      rationale: rationale || 'Override category was not in the allowed list.',
    };
  }

  return {
    decision: 'none',
    categoryName: null,
    rationale,
  };
}

/**
 * Fallback when Lemonade fails or returns no object: keep history if allowed, else none.
 */
function fallbackReview(
  historyAllowed: string | null,
): LlmCategoryReviewResult {
  if (historyAllowed) {
    return {
      decision: 'keep',
      categoryName: historyAllowed,
      rationale: 'LLM review unavailable; kept history proposal.',
      fallback: true,
    };
  }
  return {
    decision: 'none',
    categoryName: null,
    rationale: 'LLM review unavailable and no history proposal.',
    fallback: true,
  };
}
