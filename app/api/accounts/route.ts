import { getAccountsSummary } from '@/lib/advisor-data';
import { syncActual } from '@/lib/sync';

/** Returns open accounts with balances as JSON. */
export async function GET() {
  try {
    await syncActual({ force: true });
    const summary = await getAccountsSummary();
    return Response.json(summary);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to load accounts';
    return Response.json({ error: message }, { status: 500 });
  }
}
