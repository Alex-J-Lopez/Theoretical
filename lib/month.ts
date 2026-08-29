const MONTH_PATTERN = /^\d{4}-\d{2}$/;

/** Returns the current calendar month as `YYYY-MM`. */
export function currentMonth(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Extracts `YYYY-MM` from an Actual transaction date (`YYYY-MM-DD` or `YYYY-MM`).
 * Falls back to the current calendar month when the date is unparseable.
 */
export function monthFromDate(date: string): string {
  const trimmed = date.trim();
  if (isValidMonth(trimmed)) {
    return trimmed;
  }
  const match = /^(\d{4}-\d{2})/.exec(trimmed);
  if (match && isValidMonth(match[1])) {
    return match[1];
  }
  return currentMonth();
}

/** Returns true when `month` is a valid `YYYY-MM` calendar month. */
export function isValidMonth(month: string): boolean {
  if (!MONTH_PATTERN.test(month)) {
    return false;
  }

  const [year, m] = month.split('-').map(Number);
  return m >= 1 && m <= 12 && year >= 1970 && year <= 2100;
}

/**
 * Resolves a budget month string, defaulting to the current month.
 * @throws when `month` is provided but not valid `YYYY-MM`.
 */
export function resolveMonth(month?: string): string {
  if (!month) {
    return currentMonth();
  }

  if (!isValidMonth(month)) {
    throw new Error(
      `Invalid month "${month}". Use YYYY-MM format (e.g. 2025-03).`,
    );
  }

  return month;
}

/** Formats a `YYYY-MM` month string for display (e.g. "June 2026"). */
export function formatMonthLabel(month: string): string {
  const [year, m] = month.split('-');
  const date = new Date(Number(year), Number(m) - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

/**
 * Returns the month `delta` steps from `month` (-1 = previous, +1 = next).
 * @throws when `month` is not valid `YYYY-MM`.
 */
export function shiftMonth(month: string, delta: number): string {
  const resolved = resolveMonth(month);
  const [year, m] = resolved.split('-').map(Number);
  const date = new Date(year, m - 1 + delta, 1);
  const newYear = date.getFullYear();
  const newMonth = String(date.getMonth() + 1).padStart(2, '0');
  return `${newYear}-${newMonth}`;
}

/** Returns true when `month` is after the current calendar month. */
export function isAfterCurrentMonth(month: string): boolean {
  return resolveMonth(month) > currentMonth();
}
