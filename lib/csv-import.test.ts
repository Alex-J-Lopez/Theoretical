import { describe, expect, it } from 'vitest';

import {
  buildMappedRows,
  dollarsToCents,
  guessFieldMappings,
  looselyParseAmount,
  parseCsvText,
  parseDate,
  resolveAmountDollars,
  rowsToObjects,
  toImportTransactions,
} from './csv-import';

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
});
