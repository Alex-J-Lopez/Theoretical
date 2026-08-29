import type { CsvFieldMapping, CsvImportPrefs } from './types';

export type { CsvFieldMapping };

/**
 * Pure CSV import helpers (Actual-compatible mapping / date / amount behavior).
 * Server-safe; no `@actual-app/api` imports.
 */

export type CsvDateFormat =
  | 'yyyy mm dd'
  | 'yy mm dd'
  | 'mm dd yyyy'
  | 'mm dd yy'
  | 'dd mm yyyy'
  | 'dd mm yy';

export const CSV_DATE_FORMATS = [
  { format: 'yyyy mm dd' as const, label: 'YYYY MM DD' },
  { format: 'yy mm dd' as const, label: 'YY MM DD' },
  { format: 'mm dd yyyy' as const, label: 'MM DD YYYY' },
  { format: 'mm dd yy' as const, label: 'MM DD YY' },
  { format: 'dd mm yyyy' as const, label: 'DD MM YYYY' },
  { format: 'dd mm yy' as const, label: 'DD MM YY' },
];

export type CsvParseOptions = {
  delimiter: string;
  hasHeaderRow: boolean;
  skipStartLines: number;
  skipEndLines: number;
};

export type CsvMappedRow = {
  date: string | null;
  amountCents: number | null;
  payeeName: string | null;
  notes: string | null;
  /** Raw column bag for debugging / preview. */
  raw: Record<string, string>;
  error?: string;
};

export type CsvImportTransaction = {
  date: string;
  amount: number;
  payee_name?: string;
  notes?: string;
};

/** Returns true when `format` is a known CSV date format. */
export function isCsvDateFormat(format: string): format is CsvDateFormat {
  return CSV_DATE_FORMATS.some(f => f.format === format);
}

/**
 * Merges client CSV import overrides onto saved Actual prefs.
 * Explicit `null` for `parseDateFormat` or `mappings` is kept (Auto / unmapped).
 */
export function mergeCsvImportPrefs(
  saved: CsvImportPrefs,
  overrides?: Partial<CsvImportPrefs>,
): CsvImportPrefs {
  if (!overrides) return saved;
  return {
    accountId: saved.accountId,
    delimiter: overrides.delimiter ?? saved.delimiter,
    hasHeaderRow: overrides.hasHeaderRow ?? saved.hasHeaderRow,
    skipStartLines: overrides.skipStartLines ?? saved.skipStartLines,
    skipEndLines: overrides.skipEndLines ?? saved.skipEndLines,
    inOutMode: overrides.inOutMode ?? saved.inOutMode,
    outValue: overrides.outValue ?? saved.outValue,
    flipAmount: overrides.flipAmount ?? saved.flipAmount,
    parseDateFormat:
      overrides.parseDateFormat === undefined
        ? saved.parseDateFormat
        : overrides.parseDateFormat,
    mappings:
      overrides.mappings === undefined ? saved.mappings : overrides.mappings,
  };
}

/**
 * True when apply produced errors and wrote no added or updated transactions.
 */
export function isCsvImportApplyFailure(result: {
  added: string[];
  updated: string[];
  errors: unknown[];
}): boolean {
  return (
    result.errors.length > 0 &&
    result.added.length === 0 &&
    result.updated.length === 0
  );
}

/**
 * True when mappings can produce importable rows (date plus an amount source).
 */
export function hasUsableCsvMappings(
  mappings: CsvFieldMapping | null | undefined,
): boolean {
  if (!mappings) return false;
  return Boolean(
    mappings.date &&
      (mappings.amount || mappings.inflow || mappings.outflow),
  );
}

/**
 * Builds the import-complete status line, including rejected rows and sync issues.
 */
export function formatCsvImportResultMessage(result: {
  added: string[];
  updated: string[];
  errors: Array<{ message: string }>;
  syncWarning?: string;
}): string {
  let message = `Imported ${result.added.length} new, updated ${result.updated.length}.`;
  if (result.errors.length > 0) {
    const first = result.errors[0]?.message;
    message += ` ${result.errors.length} row${
      result.errors.length === 1 ? '' : 's'
    } not imported`;
    if (first) message += ` (${first})`;
    message += '.';
  }
  if (result.syncWarning) {
    message += ` ${result.syncWarning}`;
  }
  return message;
}

/**
 * Parses a CSV string into rows of string fields.
 * Supports quoted fields and escaped quotes (`""`).
 */
export function parseCsvText(
  text: string,
  options: Pick<CsvParseOptions, 'delimiter' | 'skipStartLines' | 'skipEndLines'>,
): string[][] {
  const delimiter = options.delimiter || ',';
  const lines = splitCsvLines(text);
  const start = Math.max(0, options.skipStartLines || 0);
  const endTrim = Math.max(0, options.skipEndLines || 0);
  const sliced =
    endTrim > 0 ? lines.slice(start, Math.max(start, lines.length - endTrim)) : lines.slice(start);

  return sliced
    .map(line => parseCsvLine(line, delimiter))
    .filter(cols => cols.some(c => c.trim() !== ''));
}

/** Converts raw CSV rows into objects keyed by header name or `field_N`. */
export function rowsToObjects(
  rows: string[][],
  hasHeaderRow: boolean,
): { columns: string[]; records: Record<string, string>[] } {
  if (rows.length === 0) {
    return { columns: [], records: [] };
  }

  if (hasHeaderRow) {
    const columns = rows[0].map((h, i) => {
      const name = h.trim();
      return name || `field_${i + 1}`;
    });
    const records = rows.slice(1).map(row => {
      const record: Record<string, string> = {};
      for (let i = 0; i < columns.length; i++) {
        record[columns[i]] = row[i] ?? '';
      }
      return record;
    });
    return { columns, records };
  }

  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const columns = Array.from({ length: width }, (_, i) => `field_${i + 1}`);
  const records = rows.map(row => {
    const record: Record<string, string> = {};
    for (let i = 0; i < columns.length; i++) {
      record[columns[i]] = row[i] ?? '';
    }
    return record;
  });
  return { columns, records };
}

/** Guesses field mappings from column names (and first row values as fallback). */
export function guessFieldMappings(
  columns: string[],
  sample?: Record<string, string>,
): CsvFieldMapping {
  const lower = columns.map(c => ({ raw: c, key: c.toLowerCase() }));

  function find(...needles: string[]): string | null {
    for (const needle of needles) {
      const exact = lower.find(c => c.key === needle);
      if (exact) return exact.raw;
    }
    for (const needle of needles) {
      const hit = lower.find(c => {
        if (!c.key.includes(needle)) return false;
        // "updated" contains "date" but is not a transaction date.
        if (needle === 'date' && c.key.includes('update')) return false;
        return true;
      });
      if (hit) return hit.raw;
    }
    return null;
  }

  const mapping: CsvFieldMapping = {
    date: find('date', 'posted', 'time'),
    amount: find('amount', 'value', 'sum'),
    payee: find('payee', 'description', 'memo', 'name', 'merchant'),
    notes: find('notes', 'note', 'memo', 'comment'),
    inOut: find('inout', 'in/out', 'type', 'credit/debit'),
    category: find('category'),
    outflow: find('outflow', 'debit', 'withdrawal'),
    inflow: find('inflow', 'credit', 'deposit'),
  };

  // Avoid using the same column for payee and notes when both matched "memo"
  if (mapping.payee && mapping.notes && mapping.payee === mapping.notes) {
    mapping.notes = null;
  }

  // Type headers like "Credit/Debit" match in/out, not split amount columns.
  if (mapping.inOut) {
    if (mapping.outflow === mapping.inOut) mapping.outflow = null;
    if (mapping.inflow === mapping.inOut) mapping.inflow = null;
  }

  if (!mapping.date && sample) {
    for (const col of columns) {
      if (parseDate(sample[col], 'mm dd yyyy') || parseDate(sample[col], 'yyyy mm dd')) {
        mapping.date = col;
        break;
      }
    }
  }

  return mapping;
}

/** Parses a free-form date string into `YYYY-MM-DD` using the given order. */
export function parseDate(
  str: string | null | undefined,
  order: CsvDateFormat,
): string | null {
  if (typeof str !== 'string' || !str.trim()) {
    return null;
  }

  function pad(v: string) {
    return v && v.length === 1 ? `0${v}` : v;
  }

  const dateGroups = (a: number, b: number) => (raw: string) => {
    const parts = raw
      .replace(/\bjan(\.|uary)?\b/i, '01')
      .replace(/\bfeb(\.|ruary)?\b/i, '02')
      .replace(/\bmar(\.|ch)?\b/i, '03')
      .replace(/\bapr(\.|il)?\b/i, '04')
      .replace(/\bmay\.?\b/i, '05')
      .replace(/\bjun(\.|e)?\b/i, '06')
      .replace(/\bjul(\.|y)?\b/i, '07')
      .replace(/\baug(\.|ust)?\b/i, '08')
      .replace(/\bsep(\.|tember)?\b/i, '09')
      .replace(/\boct(\.|ober)?\b/i, '10')
      .replace(/\bnov(\.|ember)?\b/i, '11')
      .replace(/\bdec(\.|ember)?\b/i, '12')
      .replace(/^[^\d]+/, '')
      .replace(/[^\d]+$/, '')
      .split(/[^\d]+/);
    if (parts.length >= 3) {
      return parts.slice(0, 3);
    }
    const digits = raw.replace(/[^\d]/g, '');
    return [digits.slice(0, a), digits.slice(a, a + b), digits.slice(a + b)];
  };

  const yearFirst = dateGroups(4, 2);
  const twoDig = dateGroups(2, 2);

  let parts: string[];
  let year: string;
  let month: string;
  let day: string;

  switch (order) {
    case 'dd mm yyyy':
      parts = twoDig(str);
      year = parts[2];
      month = parts[1];
      day = parts[0];
      break;
    case 'dd mm yy':
      parts = twoDig(str);
      year = `20${parts[2]}`;
      month = parts[1];
      day = parts[0];
      break;
    case 'yyyy mm dd':
      parts = yearFirst(str);
      year = parts[0];
      month = parts[1];
      day = parts[2];
      break;
    case 'yy mm dd':
      parts = twoDig(str);
      year = `20${parts[0]}`;
      month = parts[1];
      day = parts[2];
      break;
    case 'mm dd yy':
      parts = twoDig(str);
      year = `20${parts[2]}`;
      month = parts[0];
      day = parts[1];
      break;
    case 'mm dd yyyy':
    default:
      parts = twoDig(str);
      year = parts[2];
      month = parts[0];
      day = parts[1];
      break;
  }

  if (!year || !month || !day) {
    return null;
  }

  const parsed = `${year}-${pad(month)}-${pad(day)}`;
  if (!isValidIsoDate(parsed)) {
    return null;
  }
  return parsed;
}

const AUTO_DATE_FORMATS: CsvDateFormat[] = [
  'yyyy mm dd',
  'mm dd yyyy',
  'dd mm yyyy',
  'mm dd yy',
  'dd mm yy',
  'yy mm dd',
];

/** Tries four-digit then two-digit year orders when no format is selected. */
function parseDateAuto(str: string | null | undefined): string | null {
  for (const format of AUTO_DATE_FORMATS) {
    const parsed = parseDate(str, format);
    if (parsed) return parsed;
  }
  return null;
}

/** Parses a currency-like string into a dollar number (Actual looselyParseAmount-ish). */
export function looselyParseAmount(value: string | number | null | undefined): number | null {
  if (value == null || value === '') {
    return null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  let s = value.trim();
  if (!s) return null;

  const parenNeg = /^\(.*\)$/.test(s);
  if (parenNeg) {
    s = s.slice(1, -1).trim();
  }
  s = s.replace(/\u2212/g, '-');
  s = s.replace(/[$€£¥]/g, '');
  s = s.replace(/\s/g, '');
  if (!s) return null;

  // Last `.` or `,` is a decimal only when it has 1-2 or 4-9 digits after it.
  // 3 digits are treated as a thousands group (`1,234` / `1.234`).
  const decimal = s.match(/[.,]([^.,]{4,9}|[^.,]{1,2})$/);
  const extract = (part: string) => part.replace(/[^0-9-]/g, '');
  const n = decimal?.index === undefined
    ? Number.parseFloat(extract(s))
    : Number.parseFloat(
        `${extract(s.slice(0, decimal.index))}.${extract(s.slice(decimal.index + 1))}`,
      );
  if (!Number.isFinite(n)) {
    return null;
  }
  return parenNeg ? -Math.abs(n) : n;
}

/** Converts a dollar amount to integer cents. */
export function dollarsToCents(amount: number): number {
  return Math.round(amount * 100);
}

/**
 * Resolves inflow/outflow/amount fields into a signed dollar amount
 * (negative = outflow), matching Actual's import amount logic.
 */
export function resolveAmountDollars(args: {
  amount?: string | null;
  inflow?: string | null;
  outflow?: string | null;
  inOut?: string | null;
  splitMode: boolean;
  inOutMode: boolean;
  outValue: string;
  flipAmount: boolean;
}): number | null {
  const { splitMode, inOutMode, flipAmount } = args;
  const value = { outflow: 0, inflow: 0 };
  const inOut = typeof args.inOut === 'string' ? args.inOut.trim() : '';
  const outValue = args.outValue.trim();
  const useInOut = inOutMode && inOut !== '';
  const splitHasValue = hasAmountRaw(args.outflow) || hasAmountRaw(args.inflow);

  if (splitMode && !useInOut && splitHasValue) {
    const outflowParsed = parseAmountField(args.outflow, n => -Math.abs(n));
    const inflowParsed = parseAmountField(args.inflow, n => Math.abs(n));
    if (
      outflowParsed == null &&
      inflowParsed == null &&
      (hasAmountRaw(args.outflow) || hasAmountRaw(args.inflow))
    ) {
      return null;
    }
    value.outflow = outflowParsed ?? 0;
    value.inflow = value.outflow ? 0 : (inflowParsed ?? 0);
  } else {
    const amount = parseAmountField(args.amount, n => n);
    if (amount == null) {
      if (hasAmountRaw(args.amount)) return null;
    } else if (amount >= 0) {
      value.inflow = amount;
    } else {
      value.outflow = amount;
    }
  }

  if (useInOut) {
    const transactionValue = value.outflow || value.inflow;
    if (inOut.toLowerCase() === outValue.toLowerCase()) {
      value.outflow = -Math.abs(transactionValue);
      value.inflow = 0;
    } else {
      value.inflow = Math.abs(transactionValue);
      value.outflow = 0;
    }
  }

  if (flipAmount) {
    const oldInflow = value.inflow;
    value.inflow = Math.abs(value.outflow);
    value.outflow = -Math.abs(oldInflow);
  }

  const dollars = value.outflow || value.inflow;
  if (dollars === 0 && !args.amount && !args.inflow && !args.outflow) {
    return null;
  }
  return dollars;
}

export type BuildMappedRowsOptions = CsvParseOptions & {
  mappings: CsvFieldMapping | null;
  parseDateFormat: string | null;
  flipAmount: boolean;
  inOutMode: boolean;
  outValue: string;
};

export type ResolvedCsvImport = {
  columns: string[];
  rows: CsvMappedRow[];
  mappings: CsvFieldMapping;
};

export type ResolveCsvImportOptions = {
  /**
   * When true (default), guess date/amount if retained mappings are unusable.
   * Apply must pass false so a write cannot ignore the current dropdowns.
   */
  guessIfUnusable?: boolean;
};

const EMPTY_CSV_FIELD_MAPPING: CsvFieldMapping = {
  date: null,
  amount: null,
  payee: null,
  notes: null,
  inOut: null,
  category: null,
  outflow: null,
  inflow: null,
};

/** Drops mapped columns that are not in the parsed CSV. */
function retainKnownColumnMappings(
  mappings: CsvFieldMapping,
  columns: string[],
): CsvFieldMapping {
  const known = new Set(columns);
  const retained = { ...mappings };
  for (const key of Object.keys(retained) as Array<keyof CsvFieldMapping>) {
    const column = retained[key];
    if (column != null && !known.has(column)) {
      retained[key] = null;
    }
  }
  return retained;
}

/**
 * Parses CSV once and maps rows.
 * Guesses date/amount when saved mappings are missing or unusable, unless
 * `guessIfUnusable` is false so apply honors the current mapping.
 */
export function resolveCsvImport(
  csvText: string,
  options: BuildMappedRowsOptions,
  resolveOptions: ResolveCsvImportOptions = {},
): ResolvedCsvImport {
  const guessIfUnusable = resolveOptions.guessIfUnusable ?? true;
  const rawRows = parseCsvText(csvText, options);
  const { columns, records } = rowsToObjects(rawRows, options.hasHeaderRow);
  const retained = options.mappings
    ? retainKnownColumnMappings(options.mappings, columns)
    : null;
  const mappings: CsvFieldMapping =
    retained && hasUsableCsvMappings(retained)
      ? retained
      : guessIfUnusable
        ? guessFieldMappings(columns, records[0])
        : (retained ?? EMPTY_CSV_FIELD_MAPPING);
  return {
    columns,
    rows: mapRecords(records, { ...options, mappings }),
    mappings,
  };
}

/** Parses CSV text and maps rows into dates/amounts ready for import. */
export function buildMappedRows(
  csvText: string,
  options: BuildMappedRowsOptions & { mappings: CsvFieldMapping },
): { columns: string[]; rows: CsvMappedRow[] } {
  const resolved = resolveCsvImport(csvText, options);
  return { columns: resolved.columns, rows: resolved.rows };
}

/** Filters mapped rows into Actual `importTransactions` payloads. */
export function toImportTransactions(rows: CsvMappedRow[]): CsvImportTransaction[] {
  const out: CsvImportTransaction[] = [];
  for (const row of rows) {
    if (row.error || !row.date || row.amountCents == null) continue;
    const tx: CsvImportTransaction = {
      date: row.date,
      amount: row.amountCents,
    };
    if (row.payeeName) tx.payee_name = row.payeeName;
    if (row.notes) tx.notes = row.notes;
    out.push(tx);
  }
  return out;
}

function mapRecords(
  records: Record<string, string>[],
  options: BuildMappedRowsOptions & { mappings: CsvFieldMapping },
): CsvMappedRow[] {
  const splitMode = !!(options.mappings.outflow || options.mappings.inflow);

  return records.map(record => {
    const mapped = applyFieldMappings(record, options.mappings);
    const dateRaw = mapped.date;
    const date =
      options.parseDateFormat && isCsvDateFormat(options.parseDateFormat)
        ? parseDate(dateRaw, options.parseDateFormat)
        : parseDateAuto(dateRaw);

    const dollars = resolveAmountDollars({
      amount: mapped.amount,
      inflow: mapped.inflow,
      outflow: mapped.outflow,
      inOut: mapped.inOut,
      splitMode,
      inOutMode: options.inOutMode,
      outValue: options.outValue,
      flipAmount: options.flipAmount,
    });

    const amountCents = dollars == null ? null : dollarsToCents(dollars);
    let error: string | undefined;
    if (!date) error = 'Invalid date';
    else if (amountCents == null) error = 'Invalid amount';

    return {
      date,
      amountCents,
      payeeName: mapped.payee?.trim() || null,
      notes: mapped.notes?.trim() || null,
      raw: record,
      error,
    } satisfies CsvMappedRow;
  });
}

function applyFieldMappings(
  record: Record<string, string>,
  mappings: CsvFieldMapping,
): Record<string, string | null> {
  const result: Record<string, string | null> = {};
  for (const [field, column] of Object.entries(mappings) as Array<
    [keyof CsvFieldMapping, string | null]
  >) {
    result[field] = column ? (record[column] ?? null) : null;
  }
  return result;
}

function parseAmountField(
  amount: string | null | undefined,
  mapper: (parsed: number) => number,
): number | null {
  const parsed = looselyParseAmount(amount);
  if (parsed === null) return null;
  return mapper(parsed);
}

/** True when an amount cell is present, including whitespace-only garbage. */
function hasAmountRaw(value: string | null | undefined): boolean {
  return value != null && value !== '';
}

function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

function splitCsvLines(text: string): string[] {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      current += ch;
      continue;
    }
    if (ch === '\n' && !inQuotes) {
      lines.push(current);
      current = '';
      continue;
    }
    current += ch;
  }
  if (current.length > 0 || text.endsWith('\n') || text.endsWith('\r\n')) {
    lines.push(current);
  }
  return lines.filter((line, idx, arr) => !(idx === arr.length - 1 && line === ''));
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === delimiter && !inQuotes) {
      fields.push(current);
      current = '';
      continue;
    }
    current += ch;
  }
  fields.push(current);
  return fields;
}
