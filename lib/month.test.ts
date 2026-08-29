import { describe, expect, it } from 'vitest';

import { currentMonth, monthFromDate } from './month';

describe('monthFromDate', () => {
  it('extracts YYYY-MM from an Actual transaction date', () => {
    expect(monthFromDate('2025-11-03')).toBe('2025-11');
    expect(monthFromDate('2026-01-31')).toBe('2026-01');
  });

  it('accepts a bare YYYY-MM month', () => {
    expect(monthFromDate('2025-03')).toBe('2025-03');
  });

  it('falls back to the current month when the date is unparseable', () => {
    expect(monthFromDate('not-a-date')).toBe(currentMonth());
    expect(monthFromDate('')).toBe(currentMonth());
  });
});
