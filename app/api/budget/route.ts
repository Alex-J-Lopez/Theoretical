import { getBudgetForMonth } from '@/lib/actual';
import { resolveMonth } from '@/lib/month';
import { syncActual } from '@/lib/sync';

/** Returns budget data for a month as JSON (defaults to current month). */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const month = resolveMonth(searchParams.get('month') ?? undefined);
    await syncActual({ force: true });
    const budget = await getBudgetForMonth(month);
    return Response.json(budget);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to load budget';
    return Response.json({ error: message }, { status: 500 });
  }
}
