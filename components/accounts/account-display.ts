import type { AccountItem, AccountType, AccountsSummary, Cents } from '@/lib/types';

/** Tailwind class for an account ledger balance. */
export function accountBalanceClassName(balance: Cents): string {
  if (balance < 0) return 'text-negative';
  if (balance === 0) return 'text-muted';
  return 'text-foreground';
}

/** Off-budget subtotal: net worth minus on-budget total. Integer cents. */
export function offBudgetTotal(summary: AccountsSummary): Cents {
  return summary.netWorth - summary.totalBalance;
}

/** Splits open accounts into on-budget and off-budget groups. */
export function groupAccounts(accounts: AccountItem[]): {
  onBudget: AccountItem[];
  offBudget: AccountItem[];
} {
  const onBudget: AccountItem[] = [];
  const offBudget: AccountItem[] = [];

  for (const account of accounts) {
    if (account.offbudget) {
      offBudget.push(account);
    } else {
      onBudget.push(account);
    }
  }

  return { onBudget, offBudget };
}

/** Human-readable label for an Actual account type. */
export function formatAccountType(type: AccountType): string {
  return type.charAt(0).toUpperCase() + type.slice(1);
}
