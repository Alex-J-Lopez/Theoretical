import * as api from '@actual-app/api';

import { ensureConnected } from './actual';
import {
  isCsvDateFormat,
  resolveCsvImport,
  toImportTransactions,
  type CsvDateFormat,
  type CsvFieldMapping,
  type CsvMappedRow,
  type ResolveCsvImportOptions,
} from './csv-import';
import type {
  CsvImportApplyResult,
  CsvImportPreviewResult,
  CsvImportPrefs,
} from './types';

export type CsvImportRequest = {
  accountId: string;
  csvText: string;
  prefs: Omit<CsvImportPrefs, 'accountId' | 'mappings'> & {
    mappings: CsvFieldMapping;
    parseDateFormat: string | null;
  };
  /** Skip a second CSV parse when the route already resolved rows. */
  prepared?: {
    columns: string[];
    rows: CsvMappedRow[];
  };
};

/** Parses CSV and dry-runs Actual importTransactions. */
export async function previewCsvImport(
  request: CsvImportRequest,
): Promise<CsvImportPreviewResult> {
  const { rows, columns, transactions } = prepare(request);

  const previewRows = rows.map(r => ({
    date: r.date,
    amountCents: r.amountCents,
    payeeName: r.payeeName,
    notes: r.notes,
    error: r.error,
  }));
  const errorCount = rows.filter(r => r.error).length;

  if (transactions.length === 0) {
    return {
      columns,
      rows: previewRows,
      importableCount: 0,
      errorCount,
      dryRun: { added: [], updated: [], errors: [] },
    };
  }

  await ensureConnected();
  const dryRun = await api.importTransactions(request.accountId, transactions, {
    dryRun: true,
    reimportDeleted: false,
    defaultCleared: true,
  });

  return {
    columns,
    rows: previewRows,
    importableCount: transactions.length,
    errorCount,
    dryRun: {
      added: dryRun.added ?? [],
      updated: dryRun.updated ?? [],
      errors: (dryRun.errors ?? []).map(e =>
        typeof e === 'string' ? { message: e } : { message: e.message },
      ),
    },
  };
}

/** Parses CSV and applies importTransactions for real. */
export async function applyCsvImport(
  request: CsvImportRequest,
): Promise<CsvImportApplyResult> {
  const { transactions } = prepare(request, { guessIfUnusable: false });
  if (transactions.length === 0) {
    return {
      added: [],
      updated: [],
      errors: [{ message: 'No valid transactions to import.' }],
      importedCount: 0,
    };
  }

  await ensureConnected();
  const result = await api.importTransactions(request.accountId, transactions, {
    dryRun: false,
    reimportDeleted: false,
    defaultCleared: true,
  });

  return {
    added: result.added ?? [],
    updated: result.updated ?? [],
    errors: (result.errors ?? []).map(e =>
      typeof e === 'string' ? { message: e } : { message: e.message },
    ),
    importedCount: transactions.length,
  };
}

function prepare(
  request: CsvImportRequest,
  resolveOptions?: ResolveCsvImportOptions,
) {
  const parseDateFormat: CsvDateFormat | null =
    request.prefs.parseDateFormat &&
    isCsvDateFormat(request.prefs.parseDateFormat)
      ? request.prefs.parseDateFormat
      : null;

  const { columns, rows } =
    request.prepared ??
    resolveCsvImport(
      request.csvText,
      {
        delimiter: request.prefs.delimiter || ',',
        hasHeaderRow: request.prefs.hasHeaderRow,
        skipStartLines: request.prefs.skipStartLines,
        skipEndLines: request.prefs.skipEndLines,
        mappings: request.prefs.mappings,
        parseDateFormat,
        flipAmount: request.prefs.flipAmount,
        inOutMode: request.prefs.inOutMode,
        outValue: request.prefs.outValue,
      },
      resolveOptions,
    );

  const transactions = toImportTransactions(rows).map(tx => ({
    ...tx,
    account: request.accountId,
  }));

  return { columns, rows, transactions };
}
