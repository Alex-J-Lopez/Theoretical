import { applyReallocation } from '@/lib/budget-writes';

type ReallocateRequestBody = {
  fromCategoryId?: string;
  toCategoryId?: string;
  amountCents?: number;
  month?: string;
  fromBudgetedAfter?: number;
  toBudgetedAfter?: number;
};

/** Applies a confirmed envelope reallocation and syncs with Actual. */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ReallocateRequestBody;

    if (
      !body.fromCategoryId ||
      !body.toCategoryId ||
      typeof body.amountCents !== 'number' ||
      !body.month ||
      typeof body.fromBudgetedAfter !== 'number' ||
      typeof body.toBudgetedAfter !== 'number'
    ) {
      return Response.json(
        {
          error:
            'fromCategoryId, toCategoryId, amountCents, month, fromBudgetedAfter, and toBudgetedAfter are required.',
        },
        { status: 400 },
      );
    }

    const result = await applyReallocation({
      fromCategoryId: body.fromCategoryId,
      toCategoryId: body.toCategoryId,
      amountCents: body.amountCents,
      month: body.month,
      fromBudgetedAfter: body.fromBudgetedAfter,
      toBudgetedAfter: body.toBudgetedAfter,
    });

    if (!result.ok) {
      return Response.json({ error: result.error }, { status: 400 });
    }

    return Response.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to apply reallocation';
    return Response.json({ error: message }, { status: 500 });
  }
}
