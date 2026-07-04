import { syncActual } from '@/lib/sync';

/** Syncs with Actual and returns pending categorization notifications. */
export async function POST() {
  try {
    const notification = await syncActual({ force: true });
    return Response.json({ ok: true, notification });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to sync';
    return Response.json({ error: message }, { status: 500 });
  }
}

/** Returns cached notification state, syncing only when the throttle window has passed. */
export async function GET() {
  try {
    const notification = await syncActual();
    return Response.json({ ok: true, notification });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to sync';
    return Response.json({ error: message }, { status: 500 });
  }
}
