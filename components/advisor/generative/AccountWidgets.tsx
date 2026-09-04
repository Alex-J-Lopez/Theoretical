import { formatMoney } from '@/lib/money';
import type {
  AccountDetail,
  AccountsSummary,
  CategoryTransactions,
  PayeeLeaderboard,
  TransactionItem,
} from '@/lib/types';

import { EnvelopeListRow } from '@/components/envelope/EnvelopeListRow';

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

/** Card grid of account balances. */
export function AccountVault({ data }: { data: AccountsSummary }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl bg-mint/10 px-4 py-3">
        <p className="text-xs text-muted">Net worth</p>
        <p className="text-xl font-semibold tabular-nums text-foreground">
          {formatMoney(data.netWorth)}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-card px-3 py-2.5">
          <p className="text-xs text-muted">Total balance</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
            {formatMoney(data.totalBalance)}
          </p>
        </div>
        <div className="rounded-xl bg-card px-3 py-2.5">
          <p className="text-xs text-muted">Cash</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums text-mint">
            {formatMoney(data.cash)}
          </p>
        </div>
        <div className="rounded-xl bg-card px-3 py-2.5">
          <p className="text-xs text-muted">Debt</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums text-negative">
            {formatMoney(-data.debt)}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {data.accounts.map(account => (
          <div key={account.id} className="rounded-xl bg-card px-3 py-3">
            <p className="truncate text-sm font-medium text-foreground">
              {account.name}
            </p>
            {account.offbudget && (
              <span className="text-xs text-muted">Off budget</span>
            )}
            <p className="mt-1 text-base font-semibold tabular-nums text-foreground">
              {formatMoney(account.balance)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Scrollable transaction list. */
export function TransactionFeed({
  transactions,
  title = 'Recent transactions',
}: {
  transactions: TransactionItem[];
  title?: string;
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
                {tx.date} · {tx.accountName}
                {transactionCategorySuffix(tx)}
              </p>
            </div>
            <p
              className={`shrink-0 text-sm font-medium tabular-nums ${tx.amount < 0 ? 'text-foreground' : 'text-mint'}`}
            >
              {formatMoney(tx.amount)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Single account header with transaction list. */
export function AccountDetailCard({ data }: { data: AccountDetail }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl bg-card px-4 py-4">
        <p className="text-sm font-medium text-foreground">{data.account.name}</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
          {formatMoney(data.account.balance)}
        </p>
      </div>
      <TransactionFeed
        transactions={data.transactions}
        title={`${data.account.name} transactions`}
      />
    </div>
  );
}

/** Envelope summary with category transactions. */
export function CategoryTransactionsCard({
  data,
}: {
  data: CategoryTransactions;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-xl bg-card">
        <EnvelopeListRow envelope={data.envelope} />
      </div>
      <TransactionFeed
        transactions={data.transactions}
        title={`${data.envelope.name} transactions`}
      />
    </div>
  );
}

/** Ranked payee spending leaderboard. */
export function PayeeLeaderboardCard({ data }: { data: PayeeLeaderboard }) {
  if (data.payees.length === 0) {
    return <p className="text-sm text-muted">No payee spending this month.</p>;
  }

  const maxSpent = data.payees[0]?.spent ?? 1;

  return (
    <div className="overflow-hidden rounded-xl bg-card">
      <h3 className="border-b border-border px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
        Top payees
      </h3>
      <div className="divide-y divide-border">
        {data.payees.map(item => (
          <div
            key={item.payee}
            className="flex items-center justify-between gap-3 px-4 py-3"
          >
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">
                <span className="mr-2 text-xs text-muted">#{item.rank}</span>
                {item.payee}
              </p>
              <div className="mt-1 h-1 w-full max-w-[120px] overflow-hidden rounded-full bg-border">
                <div
                  className="h-full rounded-full bg-mint"
                  style={{
                    width: `${Math.round((item.spent / maxSpent) * 100)}%`,
                  }}
                />
              </div>
              <p className="mt-1 text-xs text-muted">
                {item.transactionCount} transaction
                {item.transactionCount === 1 ? '' : 's'}
              </p>
            </div>
            <p className="shrink-0 text-sm font-medium tabular-nums text-foreground">
              {formatMoney(-item.spent)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
