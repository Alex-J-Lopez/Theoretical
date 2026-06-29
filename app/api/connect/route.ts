import { connect } from '@/lib/actual';

export async function POST() {
  try {
    await connect();
    return Response.json({ ok: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to connect';
    return Response.json({ error: message }, { status: 500 });
  }
}
