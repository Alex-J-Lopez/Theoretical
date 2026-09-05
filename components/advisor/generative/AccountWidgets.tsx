'use client';

import type {
  AccountDetail,
  AccountsSummary,
  CategoryTransactions,
  PayeeLeaderboard,
} from '@/lib/types';

import { AccountVaultView } from '@/components/accounts/AccountVaultView';
import { Money } from '@/components/privacy/Money';
import { TransactionFeed } from '@/components/accounts/TransactionFeed';
import { EnvelopeListRow } from '@/components/envelope/EnvelopeListRow';

export { TransactionFeed };

/** Vault list of account balances, shared with the Accounts page. */
export function AccountVault({ data }: { data: AccountsSummary }) {
  return <AccountVaultView data={data} />;
}

/** Single account header with transaction list. */
export function AccountDetailCard({ data }: { data: AccountDetail }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl bg-card px-4 py-4">
        <p className="text-sm font-medium text-foreground">{data.account.name}</p>
        <Money
          value={data.account.balance}
          field="balance"
          className="mt-1 text-2xl font-semibold tabular-nums text-foreground"
        />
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
            <Money
              value={-item.spent}
              field="spent"
              className="shrink-0 text-sm font-medium tabular-nums text-foreground"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
