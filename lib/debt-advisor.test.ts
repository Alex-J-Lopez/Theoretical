import { describe, expect, it } from 'vitest';

import { isOffBudgetDebtAccount } from './debt-advisor';

describe('isOffBudgetDebtAccount', () => {
  it('accepts off-budget accounts with a negative balance', () => {
    expect(
      isOffBudgetDebtAccount({ offbudget: true, balance: -12_500 }),
    ).toBe(true);
  });

  it('rejects on-budget accounts even with a negative balance', () => {
    expect(
      isOffBudgetDebtAccount({ offbudget: false, balance: -12_500 }),
    ).toBe(false);
    expect(isOffBudgetDebtAccount({ balance: -12_500 })).toBe(false);
  });

  it('rejects off-budget accounts that are not in debt', () => {
    expect(isOffBudgetDebtAccount({ offbudget: true, balance: 0 })).toBe(
      false,
    );
    expect(
      isOffBudgetDebtAccount({ offbudget: true, balance: 50_000 }),
    ).toBe(false);
  });
});
