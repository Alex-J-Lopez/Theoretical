import { connect } from '@/lib/actual';
import { resetSyncState, syncActual } from '@/lib/sync';

/** Forces a reconnect, sync, and categorization check against Actual. */
export async function POST() {
  try {
    await connect();
    await resetSyncState();
    const notification = await syncActual({ force: true });
    return Response.json({ ok: true, notification });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to connect';
    return Response.json({ error: message }, { status: 500 });
  }
}
