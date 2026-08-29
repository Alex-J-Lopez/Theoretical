/**
 * Decides whether a confirmed reallocation can be applied against live
 * envelope amounts. Uses the preview's absolute after-amounts so a retry
 * or double-click does not subtract the same cents again.
 */
export function planReallocationApply(args: {
  fromBudgeted: number;
  toBudgeted: number;
  amount: number;
  fromBudgetedAfter: number;
  toBudgetedAfter: number;
}):
  | { ok: false; error: string }
  | {
      ok: true;
      alreadyApplied: boolean;
      fromBudgeted: number;
      toBudgeted: number;
    } {
  const amount = Math.round(args.amount);
  const fromAfter = Math.round(args.fromBudgetedAfter);
  const toAfter = Math.round(args.toBudgetedAfter);
  const fromNow = args.fromBudgeted;
  const toNow = args.toBudgeted;

  if (fromNow === fromAfter && toNow === toAfter) {
    return {
      ok: true,
      alreadyApplied: true,
      fromBudgeted: fromAfter,
      toBudgeted: toAfter,
    };
  }

  const fromDelta = fromNow - fromAfter;
  const toDelta = toAfter - toNow;
  if (
    (fromDelta !== 0 && fromDelta !== amount) ||
    (toDelta !== 0 && toDelta !== amount)
  ) {
    return {
      ok: false,
      error:
        'Budget changed since this preview. Ask for a new reallocation preview.',
    };
  }

  return {
    ok: true,
    alreadyApplied: false,
    fromBudgeted: fromAfter,
    toBudgeted: toAfter,
  };
}
