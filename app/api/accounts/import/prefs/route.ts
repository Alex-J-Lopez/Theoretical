import { getCsvImportPrefs } from '@/lib/import-prefs';
import { syncActual } from '@/lib/sync';

/** Returns saved Actual CSV import prefs for one account (read-only). */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const accountId = searchParams.get('accountId');
    if (!accountId) {
      return Response.json({ error: 'accountId is required.' }, { status: 400 });
    }

    await syncActual({ force: true });
    const prefs = await getCsvImportPrefs(accountId);
    return Response.json(prefs);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to load import preferences';
    return Response.json({ error: message }, { status: 500 });
  }
}
