import {
  dismissNotification,
  getNotificationStatus,
} from '@/lib/categorization-notifications';

/** Returns the current pending categorization notification. */
export async function GET() {
  try {
    const notification = await getNotificationStatus();
    return Response.json(notification);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to load notification';
    return Response.json({ error: message }, { status: 500 });
  }
}

/** Dismisses the pending categorization notification. */
export async function DELETE() {
  try {
    const notification = await dismissNotification();
    return Response.json(notification);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to dismiss notification';
    return Response.json({ error: message }, { status: 500 });
  }
}
