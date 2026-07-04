import { applyCategorizations } from '@/lib/transactions';
import type { CategorizationApplyItem } from '@/lib/types';

type CategorizeRequestBody = {
  items: CategorizationApplyItem[];
};

/** Applies approved transaction categorizations and syncs with Actual. */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CategorizeRequestBody;

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return Response.json(
        { error: 'At least one categorization item is required.' },
        { status: 400 },
      );
    }

    for (const item of body.items) {
      if (!item.transactionId || !item.categoryId) {
        return Response.json(
          { error: 'Each item requires transactionId and categoryId.' },
          { status: 400 },
        );
      }
    }

    const result = await applyCategorizations(body.items);
    return Response.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to apply categorizations';
    return Response.json({ error: message }, { status: 500 });
  }
}
