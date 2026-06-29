/** Converts an Actual integer amount (cents) to a decimal dollar amount. */
export function toAmount(integer: number, decimalPlaces = 2): number {
  const divisor = 10 ** decimalPlaces;
  return integer / divisor;
}

/** Formats an Actual integer amount as a localized currency string. */
export function formatMoney(integer: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(toAmount(integer));
}
