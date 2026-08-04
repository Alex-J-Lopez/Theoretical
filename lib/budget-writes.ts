import * as api from '@actual-app/api';

import { ensureConnected, getBudgetForMonth } from './actual';
import {
  bumpPlannedPayment,
  findProfileByPaymentCategory,
} from './debt-profiles';
import { syncActual } from './sync';
import type { Cents } from './types';

export type ApplyReallocationArgs = {
  fromCategoryId: string;
  toCategoryId: string;
  amountCents: number;
  month: string;
};

export type ApplyReallocationSuccess = {
  ok: true;
  month: string;
  fromBudgeted: Cents;
  toBudgeted: Cents;
  plannedPaymentBumped: boolean;
};

export type ApplyCoverArgs = {
  categoryId: string;
  month: string;
};

export type ApplyCoverSuccess = {
  ok: true;
  month: string;
  amountApplied: Cents;
  toBudgetAfter: Cents;
};

export type ApplyFailure = { ok: false; error: string };

/**
 * Moves budgeted amount between two envelopes via Actual setBudgetAmount.
 * When the destination is a debt payment envelope, bumps plannedPaymentCents.
 */
export async function applyReallocation(
  args: ApplyReallocationArgs,
): Promise<ApplyReallocationSuccess | ApplyFailure> {
  const amount = Math.round(args.amountCents);
  if (amount <= 0) {
    return { ok: false, error: 'Amount must be greater than zero.' };
  }
  if (args.fromCategoryId === args.toCategoryId) {
    return { ok: false, error: 'From and to categories must differ.' };
  }

  await ensureConnected();
  const budget = await getBudgetForMonth(args.month);
  const from = budget.envelopes.find(e => e.id === args.fromCategoryId);
  const to = budget.envelopes.find(e => e.id === args.toCategoryId);

  if (!from) {
    return { ok: false, error: 'Source category not found.' };
  }
  if (!to) {
    return { ok: false, error: 'Destination category not found.' };
  }

  const fromBudgeted = from.budgeted - amount;
  const toBudgeted = to.budgeted + amount;

  await api.setBudgetAmount(budget.month, from.id, fromBudgeted);
  await api.setBudgetAmount(budget.month, to.id, toBudgeted);
  await syncActual({ force: true });

  let plannedPaymentBumped = false;
  const debtProfile = await findProfileByPaymentCategory(to.id);
  if (debtProfile) {
    await bumpPlannedPayment(debtProfile.accountId, amount);
    plannedPaymentBumped = true;
  }

  return {
    ok: true,
    month: budget.month,
    fromBudgeted,
    toBudgeted,
    plannedPaymentBumped,
  };
}

/**
 * Covers an overspent envelope by increasing its budget by the overspent amount
 * (funded from available to-budget), matching previewCoverOverspending.
 */
export async function applyCoverOverspending(
  args: ApplyCoverArgs,
): Promise<ApplyCoverSuccess | ApplyFailure> {
  await ensureConnected();
  const budget = await getBudgetForMonth(args.month);
  const envelope = budget.envelopes.find(e => e.id === args.categoryId);

  if (!envelope) {
    return { ok: false, error: 'Category not found.' };
  }

  const amountNeeded =
    envelope.balance < 0 ? Math.abs(envelope.balance) : 0;
  if (amountNeeded === 0) {
    return { ok: false, error: `${envelope.name} is not overspent.` };
  }

  const toBudget = budget.summary.toBudget;
  if (toBudget < amountNeeded) {
    return {
      ok: false,
      error: `Not enough to-budget to cover ${envelope.name} (need more available).`,
    };
  }

  const newBudgeted = envelope.budgeted + amountNeeded;
  await api.setBudgetAmount(budget.month, envelope.id, newBudgeted);
  await syncActual({ force: true });

  return {
    ok: true,
    month: budget.month,
    amountApplied: amountNeeded,
    toBudgetAfter: toBudget - amountNeeded,
  };
}
