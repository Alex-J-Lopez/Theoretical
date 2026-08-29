import { describe, expect, it } from 'vitest';

import {
  buildMappedRows,
  dollarsToCents,
  formatCsvImportResultMessage,
  guessFieldMappings,
  hasUsableCsvMappings,
  isCsvImportApplyFailure,
  looselyParseAmount,
  mergeCsvImportPrefs,
  parseCsvText,
  parseDate,
  resolveAmountDollars,
  resolveCsvImport,
  rowsToObjects,
  toImportTransactions,
} from './csv-import';
import type { CsvImportPrefs } from './types';

const SAVED_PREFS: CsvImportPrefs = {
  accountId: 'acct-1',
  delimiter: ',',
  hasHeaderRow: true,
  skipStartLines: 0,
  skipEndLines: 0,
  inOutMode: false,
  outValue: 'debit',
  flipAmount: false,
  parseDateFormat: 'mm dd yyyy',
  mappings: null,
};

describe('parseCsvText', () => {
  it('parses comma-separated rows with headers', () => {
    const rows = parseCsvText('Date,Amount,Payee\n01/15/2024,-12.50,Coffee\n', {
      delimiter: ',',
      skipStartLines: 0,
      skipEndLines: 0,
    });
    expect(rows).toEqual([
      ['Date', 'Amount', 'Payee'],
      ['01/15/2024', '-12.50', 'Coffee'],
    ]);
  });

  it('respects quoted commas and skip lines', () => {
    const rows = parseCsvText(
      'skip me\nDate,Payee,Amount\n01/02/2024,"Store, Inc",10.00\ntrailer\n',
      { delimiter: ',', skipStartLines: 1, skipEndLines: 1 },
    );
    expect(rows).toEqual([
      ['Date', 'Payee', 'Amount'],
      ['01/02/2024', 'Store, Inc', '10.00'],
    ]);
  });
});

describe('parseDate', () => {
  it('parses mm dd yyyy and yyyy mm dd', () => {
    expect(parseDate('01/15/2024', 'mm dd yyyy')).toBe('2024-01-15');
    expect(parseDate('2024-01-15', 'yyyy mm dd')).toBe('2024-01-15');
  });

  it('parses dd mm yyyy', () => {
    expect(parseDate('15/01/2024', 'dd mm yyyy')).toBe('2024-01-15');
  });
});

describe('looselyParseAmount / dollarsToCents', () => {
  it('parses currency strings', () => {
    expect(looselyParseAmount('$12.34')).toBe(12.34);
    expect(looselyParseAmount('(12.34)')).toBe(-12.34);
    expect(dollarsToCents(-12.5)).toBe(-1250);
  });

  it('parses signed European thousands amounts', () => {
    expect(looselyParseAmount('-1.234,56')).toBe(-1234.56);
    expect(looselyParseAmount('+1.234,56')).toBe(1234.56);
    expect(looselyParseAmount('1.234,56')).toBe(1234.56);
  });

  it('treats 3-digit group separators as thousands, not decimals', () => {
    expect(looselyParseAmount('1,234')).toBe(1234);
    expect(looselyParseAmount('-1,234')).toBe(-1234);
    expect(looselyParseAmount('1.234')).toBe(1234);
    expect(looselyParseAmount('1,234.56')).toBe(1234.56);
  });
});

describe('resolveAmountDollars', () => {
  it('flips amount signs when requested', () => {
    expect(
      resolveAmountDollars({
        amount: '-10',
        splitMode: false,
        inOutMode: false,
        outValue: '',
        flipAmount: true,
      }),
    ).toBe(10);
  });

  it('uses inflow/outflow columns in split mode', () => {
    expect(
      resolveAmountDollars({
        outflow: '25.00',
        inflow: '',
        splitMode: true,
        inOutMode: false,
        outValue: '',
        flipAmount: false,
      }),
    ).toBe(-25);
  });

  it('returns null for garbage or whitespace amounts instead of zero', () => {
    const base = {
      splitMode: false,
      inOutMode: false,
      outValue: '',
      flipAmount: false,
    };
    expect(resolveAmountDollars({ ...base, amount: 'N/A' })).toBeNull();
    expect(resolveAmountDollars({ ...base, amount: '   ' })).toBeNull();
    expect(resolveAmountDollars({ ...base, amount: 'abc' })).toBeNull();
    expect(resolveAmountDollars({ ...base, amount: '0' })).toBe(0);
    expect(resolveAmountDollars({ ...base, amount: '' })).toBeNull();
  });

  it('keeps signed amounts when inOutMode is on but the type cell is missing', () => {
    expect(
      resolveAmountDollars({
        amount: '-10',
        inOut: null,
        splitMode: false,
        inOutMode: true,
        outValue: 'debit',
        flipAmount: false,
      }),
    ).toBe(-10);
  });

  it('uses split columns when inOutMode is on but the type cell is missing', () => {
    expect(
      resolveAmountDollars({
        outflow: '25.00',
        inflow: '',
        inOut: '',
        splitMode: true,
        inOutMode: true,
        outValue: 'debit',
        flipAmount: false,
      }),
    ).toBe(-25);
  });

  it('falls back to the amount column when split cells are empty', () => {
    expect(
      resolveAmountDollars({
        amount: '-12.50',
        inflow: '',
        outflow: '',
        splitMode: true,
        inOutMode: false,
        outValue: '',
        flipAmount: false,
      }),
    ).toBe(-12.5);
  });

  it('trims and ignores case when comparing In/Out values', () => {
    expect(
      resolveAmountDollars({
        amount: '10',
        inOut: 'Debit ',
        splitMode: false,
        inOutMode: true,
        outValue: 'debit',
        flipAmount: false,
      }),
    ).toBe(-10);
  });

  it('treats matching outValue as outflow and other values as inflow', () => {
    expect(
      resolveAmountDollars({
        amount: '10',
        inOut: 'debit',
        splitMode: false,
        inOutMode: true,
        outValue: 'debit',
        flipAmount: false,
      }),
    ).toBe(-10);
    expect(
      resolveAmountDollars({
        amount: '10',
        inOut: 'credit',
        splitMode: false,
        inOutMode: true,
        outValue: 'debit',
        flipAmount: false,
      }),
    ).toBe(10);
  });
});

describe('mergeCsvImportPrefs', () => {
  it('keeps explicit null parseDateFormat so Auto can clear a saved format', () => {
    const merged = mergeCsvImportPrefs(SAVED_PREFS, { parseDateFormat: null });
    expect(merged.parseDateFormat).toBeNull();
  });

  it('keeps the saved date format when the client omits parseDateFormat', () => {
    const merged = mergeCsvImportPrefs(SAVED_PREFS, { delimiter: ';' });
    expect(merged.parseDateFormat).toBe('mm dd yyyy');
    expect(merged.delimiter).toBe(';');
  });

  it('returns saved prefs when overrides are omitted', () => {
    expect(mergeCsvImportPrefs(SAVED_PREFS)).toEqual(SAVED_PREFS);
  });
});

describe('isCsvImportApplyFailure', () => {
  it('is not a failure when only matching transactions were updated', () => {
    expect(
      isCsvImportApplyFailure({
        added: [],
        updated: ['tx-1'],
        errors: [{ message: 'row skipped' }],
      }),
    ).toBe(false);
  });

  it('is a failure when nothing was added or updated and errors exist', () => {
    expect(
      isCsvImportApplyFailure({
        added: [],
        updated: [],
        errors: [{ message: 'bad csv' }],
      }),
    ).toBe(true);
  });
});

describe('buildMappedRows / toImportTransactions', () => {
  it('maps a simple checking CSV into import payloads', () => {
    const csv = `Date,Amount,Payee,Notes
01/15/2024,-12.50,Coffee,Latte
01/16/2024,100.00,Payroll,Pay
`;
    const mappings = guessFieldMappings(['Date', 'Amount', 'Payee', 'Notes']);
    expect(mappings.date).toBe('Date');
    expect(mappings.amount).toBe('Amount');
    expect(mappings.payee).toBe('Payee');

    const { rows } = buildMappedRows(csv, {
      delimiter: ',',
      hasHeaderRow: true,
      skipStartLines: 0,
      skipEndLines: 0,
      mappings,
      parseDateFormat: 'mm dd yyyy',
      flipAmount: false,
      inOutMode: false,
      outValue: '',
    });

    expect(rows).toHaveLength(2);
    expect(rows[0].date).toBe('2024-01-15');
    expect(rows[0].amountCents).toBe(-1250);
    expect(rows[0].payeeName).toBe('Coffee');

    const txs = toImportTransactions(rows);
    expect(txs).toEqual([
      {
        date: '2024-01-15',
        amount: -1250,
        payee_name: 'Coffee',
        notes: 'Latte',
      },
      {
        date: '2024-01-16',
        amount: 10000,
        payee_name: 'Payroll',
        notes: 'Pay',
      },
    ]);
  });

  it('builds column keys without a header row', () => {
    const { columns, records } = rowsToObjects(
      [
        ['01/15/2024', '-5.00', 'Cafe'],
        ['01/16/2024', '1.00', 'Tip'],
      ],
      false,
    );
    expect(columns).toEqual(['field_1', 'field_2', 'field_3']);
    expect(records[0].field_1).toBe('01/15/2024');
  });

  it('maps Credit/Debit type headers as in/out, not split amount columns', () => {
    const mappings = guessFieldMappings([
      'Date',
      'Amount',
      'Payee',
      'Credit/Debit',
    ]);
    expect(mappings.amount).toBe('Amount');
    expect(mappings.inOut).toBe('Credit/Debit');
    expect(mappings.outflow).toBeNull();
    expect(mappings.inflow).toBeNull();
  });

  it('prefers Posted over Updated for the date column', () => {
    const mappings = guessFieldMappings([
      'Updated',
      'Posted',
      'Amount',
      'Payee',
    ]);
    expect(mappings.date).toBe('Posted');
  });

  it('re-guesses mappings when saved column names are not in the file', () => {
    const csv = `Date;Amount;Payee
01/15/2024;-12.50;Coffee
`;
    const resolved = resolveCsvImport(csv, {
      delimiter: ';',
      hasHeaderRow: true,
      skipStartLines: 0,
      skipEndLines: 0,
      mappings: {
        date: 'Date',
        amount: 'Amount',
        payee: 'Payee',
        notes: null,
        inOut: null,
        category: null,
        outflow: null,
        inflow: null,
      },
      parseDateFormat: 'mm dd yyyy',
      flipAmount: false,
      inOutMode: false,
      outValue: '',
    });
    expect(resolved.mappings.date).toBe('Date');
    expect(resolved.rows[0].amountCents).toBe(-1250);

    const stale = resolveCsvImport(csv, {
      delimiter: ';',
      hasHeaderRow: true,
      skipStartLines: 0,
      skipEndLines: 0,
      mappings: {
        date: 'field_1',
        amount: 'field_2',
        payee: 'field_3',
        notes: null,
        inOut: null,
        category: null,
        outflow: null,
        inflow: null,
      },
      parseDateFormat: 'mm dd yyyy',
      flipAmount: false,
      inOutMode: false,
      outValue: '',
    });
    expect(stale.mappings.date).toBe('Date');
    expect(stale.mappings.amount).toBe('Amount');
    expect(stale.rows[0].amountCents).toBe(-1250);
  });

  it('keeps usable mappings when only an optional column is missing', () => {
    const csv = `Transaction Date,Amt,Merchant,Description
01/15/2024,-12.50,Coffee,Latte
`;
    const resolved = resolveCsvImport(csv, {
      delimiter: ',',
      hasHeaderRow: true,
      skipStartLines: 0,
      skipEndLines: 0,
      mappings: {
        date: 'Transaction Date',
        amount: 'Amt',
        payee: 'Merchant',
        notes: null,
        inOut: null,
        category: 'Old Category',
        outflow: null,
        inflow: null,
      },
      parseDateFormat: 'mm dd yyyy',
      flipAmount: false,
      inOutMode: false,
      outValue: '',
    });
    expect(resolved.mappings.date).toBe('Transaction Date');
    expect(resolved.mappings.amount).toBe('Amt');
    expect(resolved.mappings.payee).toBe('Merchant');
    expect(resolved.mappings.category).toBeNull();
    expect(resolved.rows[0].payeeName).toBe('Coffee');
    expect(resolved.rows[0].amountCents).toBe(-1250);
  });

  it('does not re-guess unusable mappings when guessIfUnusable is false', () => {
    const csv = `Date,Amount,Payee
01/15/2024,-12.50,Coffee
`;
    const blank = resolveCsvImport(
      csv,
      {
        delimiter: ',',
        hasHeaderRow: true,
        skipStartLines: 0,
        skipEndLines: 0,
        mappings: {
          date: null,
          amount: null,
          payee: null,
          notes: null,
          inOut: null,
          category: null,
          outflow: null,
          inflow: null,
        },
        parseDateFormat: 'mm dd yyyy',
        flipAmount: false,
        inOutMode: false,
        outValue: '',
      },
      { guessIfUnusable: false },
    );
    expect(blank.mappings.date).toBeNull();
    expect(blank.mappings.amount).toBeNull();
    expect(hasUsableCsvMappings(blank.mappings)).toBe(false);

    const staleNames = resolveCsvImport(
      csv,
      {
        delimiter: ',',
        hasHeaderRow: true,
        skipStartLines: 0,
        skipEndLines: 0,
        mappings: {
          date: 'field_1',
          amount: 'field_2',
          payee: 'field_3',
          notes: null,
          inOut: null,
          category: null,
          outflow: null,
          inflow: null,
        },
        parseDateFormat: 'mm dd yyyy',
        flipAmount: false,
        inOutMode: false,
        outValue: '',
      },
      { guessIfUnusable: false },
    );
    expect(staleNames.mappings.date).toBeNull();
    expect(staleNames.mappings.amount).toBeNull();
    expect(hasUsableCsvMappings(staleNames.mappings)).toBe(false);
  });

  it('still maps separate Debit and Credit columns as split amounts', () => {
    const mappings = guessFieldMappings(['Date', 'Debit', 'Credit', 'Payee']);
    expect(mappings.outflow).toBe('Debit');
    expect(mappings.inflow).toBe('Credit');
    expect(mappings.inOut).toBeNull();
  });

  it('parses two-digit years in Auto date mode', () => {
    const csv = `Date,Amount,Payee
01/15/24,-12.50,Coffee
`;
    const { rows } = buildMappedRows(csv, {
      delimiter: ',',
      hasHeaderRow: true,
      skipStartLines: 0,
      skipEndLines: 0,
      mappings: guessFieldMappings(['Date', 'Amount', 'Payee']),
      parseDateFormat: null,
      flipAmount: false,
      inOutMode: false,
      outValue: '',
    });
    expect(rows[0].date).toBe('2024-01-15');
    expect(rows[0].error).toBeUndefined();
    expect(rows[0].amountCents).toBe(-1250);
  });

  it('marks unparseable amounts as errors and skips them on import', () => {
    const csv = `Date,Amount,Payee
01/15/2024,N/A,Coffee
`;
    const { rows } = buildMappedRows(csv, {
      delimiter: ',',
      hasHeaderRow: true,
      skipStartLines: 0,
      skipEndLines: 0,
      mappings: guessFieldMappings(['Date', 'Amount', 'Payee']),
      parseDateFormat: 'mm dd yyyy',
      flipAmount: false,
      inOutMode: false,
      outValue: '',
    });
    expect(rows[0].amountCents).toBeNull();
    expect(rows[0].error).toBe('Invalid amount');
    expect(toImportTransactions(rows)).toEqual([]);
  });
});

describe('formatCsvImportResultMessage', () => {
  it('includes rejected row errors on partial success', () => {
    expect(
      formatCsvImportResultMessage({
        added: ['a'],
        updated: ['b'],
        errors: [{ message: 'duplicate' }],
      }),
    ).toBe(
      'Imported 1 new, updated 1. 1 row not imported (duplicate).',
    );
  });

  it('appends a sync warning after a successful write', () => {
    expect(
      formatCsvImportResultMessage({
        added: ['a'],
        updated: [],
        errors: [],
        syncWarning: 'Could not sync after import; transactions were saved.',
      }),
    ).toBe(
      'Imported 1 new, updated 0. Could not sync after import; transactions were saved.',
    );
  });
});

describe('hasUsableCsvMappings', () => {
  it('is false for a guessed mapping with no date or amount columns', () => {
    expect(hasUsableCsvMappings(guessFieldMappings(['Foo', 'Bar', 'Baz']))).toBe(
      false,
    );
  });

  it('is true when date and amount are mapped', () => {
    expect(
      hasUsableCsvMappings(guessFieldMappings(['Date', 'Amount', 'Payee'])),
    ).toBe(true);
  });

  it('is true when date and split inflow/outflow are mapped', () => {
    expect(
      hasUsableCsvMappings(guessFieldMappings(['Date', 'Debit', 'Credit'])),
    ).toBe(true);
  });

  it('is false for null mappings', () => {
    expect(hasUsableCsvMappings(null)).toBe(false);
  });
});
