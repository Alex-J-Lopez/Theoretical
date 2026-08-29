import { describe, expect, it } from 'vitest';

import { planReallocationApply } from './reallocation-plan';

describe('planReallocationApply', () => {
  it('applies when both envelopes still match the preview before-state', () => {
    expect(
      planReallocationApply({
        fromBudgeted: 50_000,
        toBudgeted: 10_000,
        amount: 20_000,
        fromBudgetedAfter: 30_000,
        toBudgetedAfter: 30_000,
      }),
    ).toEqual({
      ok: true,
      alreadyApplied: false,
      fromBudgeted: 30_000,
      toBudgeted: 30_000,
    });
  });

  it('is a no-op when both envelopes already have the after-amounts', () => {
    expect(
      planReallocationApply({
        fromBudgeted: 30_000,
        toBudgeted: 30_000,
        amount: 20_000,
        fromBudgetedAfter: 30_000,
        toBudgetedAfter: 30_000,
      }),
    ).toEqual({
      ok: true,
      alreadyApplied: true,
      fromBudgeted: 30_000,
      toBudgeted: 30_000,
    });
  });

  it('finishes a partial write when only one envelope moved', () => {
    expect(
      planReallocationApply({
        fromBudgeted: 30_000,
        toBudgeted: 10_000,
        amount: 20_000,
        fromBudgetedAfter: 30_000,
        toBudgetedAfter: 30_000,
      }),
    ).toEqual({
      ok: true,
      alreadyApplied: false,
      fromBudgeted: 30_000,
      toBudgeted: 30_000,
    });
  });

  it('rejects when live amounts no longer match the preview', () => {
    expect(
      planReallocationApply({
        fromBudgeted: 40_000,
        toBudgeted: 10_000,
        amount: 20_000,
        fromBudgetedAfter: 30_000,
        toBudgetedAfter: 30_000,
      }),
    ).toEqual({
      ok: false,
      error:
        'Budget changed since this preview. Ask for a new reallocation preview.',
    });
  });
});
