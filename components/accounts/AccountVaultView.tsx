import Link from 'next/link';

import type { AccountItem, AccountsSummary } from '@/lib/types';

import { Money } from '@/components/privacy/Money';

import {
  accountBalanceClassName,
  groupAccounts,
  offBudgetTotal,
} from '@/components/accounts/account-display';

/** Actual-style vault: summary totals plus grouped on/off-budget account lists. */
export function AccountVaultView({ data }: { data: AccountsSummary }) {
  const { onBudget, offBudget } = groupAccounts(data.accounts);

  return (
    <div className="flex flex-col gap-3">
      <AccountSummaryRow label="All accounts" amount={data.netWorth} />

      {onBudget.length > 0 && (
        <section className="flex flex-col gap-1">
          <AccountSummaryRow label="On budget" amount={data.totalBalance} />
          <AccountGroupCard accounts={onBudget} />
        </section>
      )}

      {offBudget.length > 0 && (
        <section className="flex flex-col gap-1">
          <AccountSummaryRow
            label="Off budget"
            amount={offBudgetTotal(data)}
          />
          <AccountGroupCard accounts={offBudget} />
        </section>
      )}
    </div>
  );
}

function AccountSummaryRow({
  label,
  amount,
}: {
  label: string;
  amount: number;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-1 py-1.5">
      <span className="flex min-w-0 items-center gap-0.5 text-sm text-foreground">
        <span className="truncate">{label}</span>
        <ChevronRightIcon />
      </span>
      <Money
        value={amount}
        field="balance"
        className={`shrink-0 text-sm tabular-nums ${accountBalanceClassName(amount)}`}
      />
    </div>
  );
}

function AccountGroupCard({ accounts }: { accounts: AccountItem[] }) {
  return (
    <div className="overflow-hidden rounded-xl bg-card">
      <div className="divide-y divide-border">
        {accounts.map(account => (
          <AccountListRow key={account.id} account={account} />
        ))}
      </div>
    </div>
  );
}

function AccountListRow({ account }: { account: AccountItem }) {
  return (
    <div className="relative flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-background/80">
      {/* Stretched link keeps the full row tappable without nesting the
          Money reveal button inside an anchor (invalid HTML). */}
      <Link
        href={`/accounts/${account.id}`}
        aria-label={`View ${account.name}`}
        className="absolute inset-0"
      />
      <p className="min-w-0 truncate text-sm font-medium text-foreground">
        {account.name}
      </p>
      <Money
        value={account.balance}
        field="balance"
        className={`relative shrink-0 text-sm tabular-nums ${accountBalanceClassName(account.balance)}`}
      />
    </div>
  );
}

function ChevronRightIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-muted"
    >
      <path
        d="M6 4L10 8L6 12"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
