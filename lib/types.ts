/** Shared budget and advisor types used by API routes and UI components. */

export type Envelope = {
  id: string;
  name: string;
  groupId: string;
  groupName: string;
  budgeted: number;
  spent: number;
  balance: number;
};

export type BudgetSummary = {
  toBudget: number;
  totalBudgeted: number;
  totalSpent: number;
  totalBalance: number;
  totalIncome: number;
};

export type BudgetData = {
  month: string;
  summary: BudgetSummary;
  envelopes: Envelope[];
};

export type EnvelopeLookupResult =
  | { found: true; envelope: Envelope }
  | { found: false; error: string; suggestions: string[] };
