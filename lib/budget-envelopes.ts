import type { Envelope } from './types';

/** Category row from getBudgetMonth or nested under getCategoryGroups. */
export type BudgetCategoryInput = {
  id: string;
  name: string;
  hidden?: boolean;
  budgeted?: number;
  spent?: number;
  balance?: number;
};

/** Category group row from getBudgetMonth or getCategoryGroups. */
export type BudgetGroupInput = {
  id: string;
  name: string;
  is_income?: boolean;
  hidden?: boolean;
  categories?: BudgetCategoryInput[];
};

/** True when a group is a visible (non-income, non-hidden) expense group. */
export function isVisibleExpenseGroup(group: BudgetGroupInput): boolean {
  return !group.is_income && !group.hidden;
}

/** True when a category is not individually hidden. */
export function isVisibleCategory(category: BudgetCategoryInput): boolean {
  return !category.hidden;
}

/**
 * Maps Actual budget month groups to visible expense envelopes.
 * Omits income groups, hidden groups, and hidden categories.
 */
export function mapBudgetGroupsToEnvelopes(
  groups: BudgetGroupInput[],
): Envelope[] {
  return groups
    .filter(isVisibleExpenseGroup)
    .flatMap(group =>
      (group.categories ?? [])
        .filter(isVisibleCategory)
        .map(cat => ({
          id: cat.id,
          name: cat.name,
          groupId: group.id,
          groupName: group.name,
          budgeted: cat.budgeted ?? 0,
          spent: cat.spent ?? 0,
          balance: cat.balance ?? 0,
        })),
    );
}

/**
 * Builds categorization allow-lists from category groups using the same
 * visibility rules as envelope mapping.
 */
export function mapCategoryGroupsToExpenseMap(groups: BudgetGroupInput[]): {
  expenseCategories: string[];
  categoryIdByName: Map<string, string>;
} {
  const visible = groups
    .filter(isVisibleExpenseGroup)
    .flatMap(group =>
      (group.categories ?? []).filter(
        cat => isVisibleCategory(cat) && cat.name,
      ),
    );

  const categoryIdByName = new Map(visible.map(cat => [cat.name, cat.id]));
  return {
    expenseCategories: visible.map(cat => cat.name),
    categoryIdByName,
  };
}
