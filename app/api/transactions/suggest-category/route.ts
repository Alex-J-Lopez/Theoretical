import { rerunLlmReview } from '@/lib/categorization-graph';
import type { CategorizationSuggestRequest } from '@/lib/types';

type SuggestRequestBody = CategorizationSuggestRequest;

/**
 * POST /api/transactions/suggest-category
 * Re-runs LLM category review for a rejected proposal with excludeCategories.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as SuggestRequestBody;

    if (
      !body.transactionId ||
      !body.accountId ||
      !body.payee ||
      !body.date ||
      !body.accountName ||
      typeof body.amount !== 'number'
    ) {
      return Response.json(
        {
          error:
            'transactionId, accountId, accountName, payee, amount, and date are required.',
        },
        { status: 400 },
      );
    }

    if (!Array.isArray(body.excludeCategories)) {
      return Response.json(
        { error: 'excludeCategories must be an array of category names.' },
        { status: 400 },
      );
    }

    const proposal = await rerunLlmReview({
      transactionId: body.transactionId,
      accountId: body.accountId,
      accountName: body.accountName,
      payee: body.payee,
      amount: body.amount,
      date: body.date,
      excludeCategories: body.excludeCategories,
      historySuggestion: body.historySuggestion,
    });

    return Response.json(proposal);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to suggest category';
    return Response.json({ error: message }, { status: 500 });
  }
}
