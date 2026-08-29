import * as api from '@actual-app/api';

import { ensureConnected, getBudgetForMonth } from './actual';
import {
  bumpPlannedPayment,
  findProfileByPaymentCategory,
  plannedPaymentIncreaseFromReallocation,
} from './debt-profiles';
import { planReallocationApply } from './reallocation-plan';
import { syncActual } from './sync';
import type { Cents } from './types';

export type ApplyReallocationArgs = {
  fromCategoryId: string;
  toCategoryId: string;
  amountCents: number;
  month: string;
  fromBudgetedAfter: Cents;
  toBudgetedAfter: Cents;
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
 * Writes the preview's absolute after-amounts so a retry is a no-op.
 * When the destination is a debt payment envelope, raises plannedPaymentCents
 * only by the amount that budgeted now exceeds the stored plan.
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

  const plan = planReallocationApply({
    fromBudgeted: from.budgeted,
    toBudgeted: to.budgeted,
    amount,
    fromBudgetedAfter: args.fromBudgetedAfter,
    toBudgetedAfter: args.toBudgetedAfter,
  });
  if (!plan.ok) {
    return plan;
  }

  const { fromBudgeted, toBudgeted, alreadyApplied } = plan;

  if (alreadyApplied) {
    return {
      ok: true,
      month: budget.month,
      fromBudgeted,
      toBudgeted,
      plannedPaymentBumped: false,
    };
  }

  // Look up the debt profile before mutating Actual so a later lookup
  // failure cannot hide a successful envelope write from the confirm card.
  const debtProfile = await findProfileByPaymentCategory(to.id);

  if (from.budgeted !== fromBudgeted) {
    await api.setBudgetAmount(budget.month, from.id, fromBudgeted);
  }
  if (to.budgeted !== toBudgeted) {
    try {
      await api.setBudgetAmount(budget.month, to.id, toBudgeted);
    } catch (err) {
      if (from.budgeted !== fromBudgeted) {
        try {
          await api.setBudgetAmount(budget.month, from.id, from.budgeted);
        } catch {
          // Prefer the destination write error; source may already have moved.
        }
      }
      throw err;
    }
  }

  // Actual amounts are already committed. Sync / planned-payment bump are
  // secondary — failing them must not look like a failed apply (retry would
  // move the same cents a second time).
  await syncActualBestEffort();
  const bumpCents = debtProfile
    ? plannedPaymentIncreaseFromReallocation(
        to.budgeted,
        toBudgeted,
        debtProfile.plannedPaymentCents,
      )
    : 0;
  const plannedPaymentBumped =
    debtProfile && bumpCents > 0
      ? await bumpPlannedPaymentBestEffort(debtProfile.accountId, bumpCents)
      : false;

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
  await syncActualBestEffort();

  return {
    ok: true,
    month: budget.month,
    amountApplied: amountNeeded,
    toBudgetAfter: toBudget - amountNeeded,
  };
}

/**
 * Syncs after a successful setBudgetAmount. Errors are swallowed so the
 * confirm card can treat the write as applied instead of offering a retry.
 */
async function syncActualBestEffort(): Promise<void> {
  try {
    await syncActual({ force: true });
  } catch {
    // Local Actual already has the new amounts.
  }
}

/**
 * Bumps a stored debt planned payment after a successful reallocation.
 * Returns false when the file write fails so the HTTP response stays ok.
 */
async function bumpPlannedPaymentBestEffort(
  accountId: string,
  amount: number,
): Promise<boolean> {
  try {
    await bumpPlannedPayment(accountId, amount);
    return true;
  } catch {
    return false;
  }
}
