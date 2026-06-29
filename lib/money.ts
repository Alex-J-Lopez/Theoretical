export function toAmount(integer: number, decimalPlaces = 2): number {
  const divisor = 10 ** decimalPlaces;
  return integer / divisor;
}

export function formatMoney(integer: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(toAmount(integer));
}
