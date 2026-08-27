import {
  mergeCsvImportPrefs,
  parseCsvText,
  rowsToObjects,
} from '@/lib/csv-import';
import { getCsvImportPrefs, withGuessedMappings } from '@/lib/import-prefs';
import { previewCsvImport } from '@/lib/import-transactions';
import type { CsvFieldMapping, CsvImportPrefs } from '@/lib/types';
import { syncActual } from '@/lib/sync';

type PreviewBody = {
  accountId?: string;
  csvText?: string;
  prefs?: Partial<CsvImportPrefs> & { mappings?: CsvFieldMapping | null };
};

/** Dry-runs a CSV import for the given account. */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as PreviewBody;
    if (!body.accountId || typeof body.csvText !== 'string') {
      return Response.json(
        { error: 'accountId and csvText are required.' },
        { status: 400 },
      );
    }

    await syncActual({ force: true });
    const saved = await getCsvImportPrefs(body.accountId);
    const merged = mergeCsvImportPrefs(saved, body.prefs);

    const rawRows = parseCsvText(body.csvText, merged);
    const { columns, records } = rowsToObjects(rawRows, merged.hasHeaderRow);
    const withMappings = withGuessedMappings(
      { ...merged, mappings: merged.mappings },
      columns,
      records[0],
    );

    if (!withMappings.mappings) {
      return Response.json(
        { error: 'Could not determine CSV column mappings.' },
        { status: 400 },
      );
    }

    const result = await previewCsvImport({
      accountId: body.accountId,
      csvText: body.csvText,
      prefs: {
        ...withMappings,
        mappings: withMappings.mappings,
      },
    });

    return Response.json({
      ...result,
      prefs: withMappings,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to preview CSV import';
    return Response.json({ error: message }, { status: 500 });
  }
}
