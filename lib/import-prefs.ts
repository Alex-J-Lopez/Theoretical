import * as api from '@actual-app/api';

import { ensureConnected } from './actual';
import {
  guessFieldMappings,
  isCsvDateFormat,
  type CsvFieldMapping,
} from './csv-import';
import type { CsvImportPrefs } from './types';

const EMPTY_MAPPINGS: CsvFieldMapping = {
  date: null,
  amount: null,
  payee: null,
  notes: null,
  inOut: null,
  category: null,
  outflow: null,
  inflow: null,
};

/**
 * Reads Actual synced prefs for CSV import options on one account.
 * Does not write prefs.
 */
export async function getCsvImportPrefs(
  accountId: string,
): Promise<CsvImportPrefs> {
  await ensureConnected();
  const prefs = await api.getPreferences();

  const mappingsRaw = prefs[`csv-mappings-${accountId}` as keyof typeof prefs];
  let mappings: CsvFieldMapping | null = null;
  if (typeof mappingsRaw === 'string' && mappingsRaw.trim()) {
    try {
      const parsed = JSON.parse(mappingsRaw) as Partial<CsvFieldMapping>;
      mappings = { ...EMPTY_MAPPINGS, ...parsed };
    } catch {
      mappings = null;
    }
  }

  const parseDateRaw =
    prefs[`parse-date-${accountId}-csv` as keyof typeof prefs];
  const parseDateFormat =
    typeof parseDateRaw === 'string' && isCsvDateFormat(parseDateRaw)
      ? parseDateRaw
      : null;

  return {
    accountId,
    delimiter: String(prefs[`csv-delimiter-${accountId}` as keyof typeof prefs] || ','),
    hasHeaderRow:
      String(prefs[`csv-has-header-${accountId}` as keyof typeof prefs] ?? 'true') !==
      'false',
    skipStartLines:
      parseInt(
        String(prefs[`csv-skip-start-lines-${accountId}` as keyof typeof prefs] || '0'),
        10,
      ) || 0,
    skipEndLines:
      parseInt(
        String(prefs[`csv-skip-end-lines-${accountId}` as keyof typeof prefs] || '0'),
        10,
      ) || 0,
    inOutMode:
      String(prefs[`csv-in-out-mode-${accountId}` as keyof typeof prefs]) === 'true',
    outValue: String(prefs[`csv-out-value-${accountId}` as keyof typeof prefs] ?? ''),
    flipAmount:
      String(prefs[`flip-amount-${accountId}-csv` as keyof typeof prefs]) === 'true',
    parseDateFormat,
    mappings,
  };
}

/**
 * Returns prefs with mappings filled from CSV columns when Actual has none saved.
 */
export function withGuessedMappings(
  prefs: CsvImportPrefs,
  columns: string[],
  sample?: Record<string, string>,
): CsvImportPrefs {
  if (prefs.mappings) return prefs;
  return {
    ...prefs,
    mappings: guessFieldMappings(columns, sample),
  };
}
