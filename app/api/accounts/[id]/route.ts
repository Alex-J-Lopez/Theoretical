import { getAccountDetailById } from '@/lib/advisor-data';
import { syncActual } from '@/lib/sync';

/** Returns one open account plus its full transaction history. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    await syncActual({ force: true });
    const result = await getAccountDetailById(id);

    if ('error' in result) {
      return Response.json(result, { status: 404 });
    }

    return Response.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to load account';
    return Response.json({ error: message }, { status: 500 });
  }
}
