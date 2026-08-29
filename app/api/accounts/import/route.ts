import {
  hasUsableCsvMappings,
  isCsvImportApplyFailure,
  mergeCsvImportPrefs,
  resolveCsvImport,
} from '@/lib/csv-import';
import { getCsvImportPrefs } from '@/lib/import-prefs';
import { applyCsvImport } from '@/lib/import-transactions';
import type { CsvFieldMapping, CsvImportPrefs } from '@/lib/types';
import { syncActual } from '@/lib/sync';

type ApplyBody = {
  accountId?: string;
  csvText?: string;
  prefs?: Partial<CsvImportPrefs> & { mappings?: CsvFieldMapping | null };
};

/** Applies a CSV import for the given account. */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ApplyBody;
    if (!body.accountId || typeof body.csvText !== 'string') {
      return Response.json(
        { error: 'accountId and csvText are required.' },
        { status: 400 },
      );
    }

    await syncActual({ force: true });
    const saved = await getCsvImportPrefs(body.accountId);
    const merged = mergeCsvImportPrefs(saved, body.prefs);
    const resolved = resolveCsvImport(body.csvText, merged, {
      guessIfUnusable: false,
    });

    if (!hasUsableCsvMappings(resolved.mappings)) {
      return Response.json(
        { error: 'Could not determine CSV column mappings.' },
        { status: 400 },
      );
    }

    const result = await applyCsvImport({
      accountId: body.accountId,
      csvText: body.csvText,
      prefs: {
        ...merged,
        mappings: resolved.mappings,
      },
      prepared: {
        columns: resolved.columns,
        rows: resolved.rows,
      },
    });

    if (isCsvImportApplyFailure(result)) {
      return Response.json(result, { status: 400 });
    }

    try {
      await syncActual({ force: true });
    } catch {
      return Response.json({
        ...result,
        syncWarning:
          'Could not sync after import; transactions were saved.',
      });
    }
    return Response.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to apply CSV import';
    return Response.json({ error: message }, { status: 500 });
  }
}
