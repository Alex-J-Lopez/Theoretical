import { describe, expect, it } from 'vitest';

import type { AccountItem, AccountsSummary } from '@/lib/types';

import {
  accountBalanceClassName,
  formatAccountType,
  groupAccounts,
  offBudgetTotal,
} from './account-display';

function account(partial: Partial<AccountItem> & Pick<AccountItem, 'id' | 'name'>): AccountItem {
  return {
    balance: 0,
    ...partial,
  };
}

describe('accountBalanceClassName', () => {
  it('uses negative color for negative balances', () => {
    expect(accountBalanceClassName(-496323)).toBe('text-negative');
  });

  it('uses muted color for a zero balance', () => {
    expect(accountBalanceClassName(0)).toBe('text-muted');
  });

  it('uses foreground color for positive balances', () => {
    expect(accountBalanceClassName(402385)).toBe('text-foreground');
  });
});

describe('offBudgetTotal', () => {
  it('is net worth minus on-budget total', () => {
    const summary: AccountsSummary = {
      accounts: [],
      netWorth: 1_122_161,
      totalBalance: 1_586_642,
      cash: 2_323_183,
      debt: 1_201_022,
    };

    expect(offBudgetTotal(summary)).toBe(-464_481);
  });
});

describe('groupAccounts', () => {
  it('splits on-budget and off-budget accounts, treating missing offbudget as on-budget', () => {
    const checking = account({ id: '1', name: 'Checking', balance: 100 });
    const savings = account({
      id: '2',
      name: 'Savings',
      balance: 200,
      offbudget: false,
    });
    const ira = account({
      id: '3',
      name: 'IRA',
      balance: 300,
      offbudget: true,
    });

    expect(groupAccounts([checking, savings, ira])).toEqual({
      onBudget: [checking, savings],
      offBudget: [ira],
    });
  });

  it('returns empty groups when there are no accounts', () => {
    expect(groupAccounts([])).toEqual({ onBudget: [], offBudget: [] });
  });
});

describe('formatAccountType', () => {
  it('capitalizes the account type for display', () => {
    expect(formatAccountType('checking')).toBe('Checking');
    expect(formatAccountType('credit')).toBe('Credit');
  });
});
