import type { TransactionItem } from '@/lib/types';

import { Money } from '@/components/privacy/Money';

/** Formats category or transfer label for transaction list rows. */
function transactionCategorySuffix(tx: TransactionItem): string {
  if (tx.isTransfer) {
    return ' · Transfer';
  }
  if (tx.categoryName) {
    return ` · ${tx.categoryName}`;
  }
  return '';
}

/** Scrollable transaction list used by account detail and advisor widgets. */
export function TransactionFeed({
  transactions,
  title = 'Recent transactions',
  showAccountName = true,
}: {
  transactions: TransactionItem[];
  title?: string;
  /** When false, omit the account name (useful on a single-account page). */
  showAccountName?: boolean;
}) {
  if (transactions.length === 0) {
    return <p className="text-sm text-muted">No transactions found.</p>;
  }

  return (
    <div className="overflow-hidden rounded-xl bg-card">
      <h3 className="border-b border-border px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
        {title}
      </h3>
      <div className="divide-y divide-border">
        {transactions.map(tx => (
          <div
            key={tx.id}
            className="flex items-center justify-between gap-3 px-4 py-3"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">
                {tx.payee}
              </p>
              <p className="text-xs text-muted">
                {tx.date}
                {showAccountName ? ` · ${tx.accountName}` : ''}
                {transactionCategorySuffix(tx)}
              </p>
            </div>
            <Money
              value={tx.amount}
              field="balance"
              className={`shrink-0 text-sm font-medium tabular-nums ${tx.amount < 0 ? 'text-foreground' : 'text-mint'}`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
