import { applyCoverOverspending } from '@/lib/budget-writes';

type CoverRequestBody = {
  categoryId?: string;
  month?: string;
};

/** Applies a confirmed cover-overspending action and syncs with Actual. */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CoverRequestBody;

    if (!body.categoryId || !body.month) {
      return Response.json(
        { error: 'categoryId and month are required.' },
        { status: 400 },
      );
    }

    const result = await applyCoverOverspending({
      categoryId: body.categoryId,
      month: body.month,
    });

    if (!result.ok) {
      return Response.json({ error: result.error }, { status: 400 });
    }

    return Response.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to apply cover overspending';
    return Response.json({ error: message }, { status: 500 });
  }
}
