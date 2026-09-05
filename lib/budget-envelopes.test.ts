import { describe, expect, it } from 'vitest';

import {
  mapBudgetGroupsToEnvelopes,
  mapCategoryGroupsToExpenseMap,
  type BudgetGroupInput,
} from './budget-envelopes';

const sampleGroups: BudgetGroupInput[] = [
  {
    id: 'g-expense',
    name: 'Monthly Bills',
    categories: [
      {
        id: 'c-visible',
        name: 'Groceries',
        budgeted: 50000,
        spent: 10000,
        balance: 40000,
      },
      {
        id: 'c-hidden',
        name: 'Old Subscription',
        hidden: true,
        budgeted: 0,
        spent: 0,
        balance: 0,
      },
    ],
  },
  {
    id: 'g-hidden',
    name: 'Archived',
    hidden: true,
    categories: [
      {
        id: 'c-in-hidden-group',
        name: 'Legacy Fund',
        budgeted: 1000,
        spent: 0,
        balance: 1000,
      },
    ],
  },
  {
    id: 'g-income',
    name: 'Income',
    is_income: true,
    categories: [
      {
        id: 'c-paycheck',
        name: 'Paycheck',
        budgeted: 0,
        spent: 0,
        balance: 0,
      },
    ],
  },
];

describe('mapBudgetGroupsToEnvelopes', () => {
  it('includes visible expense categories', () => {
    const envelopes = mapBudgetGroupsToEnvelopes(sampleGroups);

    expect(envelopes).toHaveLength(1);
    expect(envelopes[0]).toMatchObject({
      id: 'c-visible',
      name: 'Groceries',
      groupId: 'g-expense',
      groupName: 'Monthly Bills',
      budgeted: 50000,
      spent: 10000,
      balance: 40000,
    });
  });

  it('omits individually hidden categories', () => {
    const envelopes = mapBudgetGroupsToEnvelopes(sampleGroups);

    expect(envelopes.map(envelope => envelope.name)).not.toContain(
      'Old Subscription',
    );
  });

  it('omits categories in hidden groups', () => {
    const envelopes = mapBudgetGroupsToEnvelopes(sampleGroups);

    expect(envelopes.map(envelope => envelope.name)).not.toContain(
      'Legacy Fund',
    );
  });

  it('omits income groups', () => {
    const envelopes = mapBudgetGroupsToEnvelopes(sampleGroups);

    expect(envelopes.map(envelope => envelope.name)).not.toContain('Paycheck');
  });

  it('treats missing hidden as visible', () => {
    const groups: BudgetGroupInput[] = [
      {
        id: 'g1',
        name: 'Everyday',
        categories: [{ id: 'c1', name: 'Food' }],
      },
    ];

    expect(mapBudgetGroupsToEnvelopes(groups)).toHaveLength(1);
  });
});

describe('mapCategoryGroupsToExpenseMap', () => {
  it('returns the same visible names and id map as envelope mapping', () => {
    const { expenseCategories, categoryIdByName } =
      mapCategoryGroupsToExpenseMap(sampleGroups);

    expect(expenseCategories).toEqual(['Groceries']);
    expect(categoryIdByName.get('Groceries')).toBe('c-visible');
    expect(categoryIdByName.has('Old Subscription')).toBe(false);
    expect(categoryIdByName.has('Legacy Fund')).toBe(false);
    expect(categoryIdByName.has('Paycheck')).toBe(false);
  });
});
