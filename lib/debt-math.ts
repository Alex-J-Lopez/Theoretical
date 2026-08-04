/**
 * Pure debt payoff simulation (no Actual / filesystem I/O).
 * All money values are integer cents.
 */

import type { DebtKind } from './types';

export type { DebtKind };

export type PayoffInput = {
  /** Positive principal owed (absolute value of negative account balance). */
  balanceCents: number;
  /** Annual percentage rate, e.g. 6.9 for 6.9%. */
  aprPercent: number;
  /** Planned monthly payment in cents. */
  paymentCents: number;
};

export type PayoffBalancePoint = {
  /** 0 = today / start; each step is one month later. */
  monthOffset: number;
  balanceCents: number;
};

export type PayoffResult = {
  months: number;
  totalInterestCents: number;
  totalPaidCents: number;
  /** True when payment does not cover monthly interest (never pays off). */
  payoffImpossible: boolean;
  /** Remaining balance at start (0) and after each payment month. */
  balanceSeries: PayoffBalancePoint[];
};

export type StrategyDebt = PayoffInput & { id: string; name: string };

export type StrategyComparison = {
  strategy: 'current' | 'avalanche' | 'snowball';
  monthsToDebtFree: number;
  totalInterestCents: number;
  /** Debt ids in payoff priority order (avalanche/snowball) or declaration order (current). */
  order: string[];
  payoffImpossible: boolean;
};

const DEFAULT_MAX_MONTHS = 600;

/** Monthly interest in cents for a balance at a given APR. */
export function monthlyInterestCents(
  balanceCents: number,
  aprPercent: number,
): number {
  if (balanceCents <= 0 || aprPercent <= 0) {
    return 0;
  }
  return Math.round((balanceCents * aprPercent) / 100 / 12);
}

/**
 * Simulate paying a single debt until balance is cleared or maxMonths is hit.
 * Each month: accrue interest, then apply payment (capped at balance + interest).
 */
export function simulatePayoff(
  input: PayoffInput,
  maxMonths = DEFAULT_MAX_MONTHS,
): PayoffResult {
  const { aprPercent, paymentCents } = input;
  let balance = Math.max(0, Math.round(input.balanceCents));

  if (balance === 0) {
    return {
      months: 0,
      totalInterestCents: 0,
      totalPaidCents: 0,
      payoffImpossible: false,
      balanceSeries: [{ monthOffset: 0, balanceCents: 0 }],
    };
  }

  if (paymentCents <= 0) {
    return {
      months: 0,
      totalInterestCents: 0,
      totalPaidCents: 0,
      payoffImpossible: true,
      balanceSeries: [{ monthOffset: 0, balanceCents: balance }],
    };
  }

  const firstInterest = monthlyInterestCents(balance, aprPercent);
  if (paymentCents <= firstInterest) {
    return {
      months: 0,
      totalInterestCents: 0,
      totalPaidCents: 0,
      payoffImpossible: true,
      balanceSeries: [{ monthOffset: 0, balanceCents: balance }],
    };
  }

  const balanceSeries: PayoffBalancePoint[] = [
    { monthOffset: 0, balanceCents: balance },
  ];
  let months = 0;
  let totalInterest = 0;
  let totalPaid = 0;

  while (balance > 0 && months < maxMonths) {
    const interest = monthlyInterestCents(balance, aprPercent);
    balance += interest;
    totalInterest += interest;

    const payment = Math.min(paymentCents, balance);
    balance -= payment;
    totalPaid += payment;
    months += 1;
    balanceSeries.push({ monthOffset: months, balanceCents: balance });
  }

  if (balance > 0) {
    return {
      months,
      totalInterestCents: totalInterest,
      totalPaidCents: totalPaid,
      payoffImpossible: true,
      balanceSeries,
    };
  }

  return {
    months,
    totalInterestCents: totalInterest,
    totalPaidCents: totalPaid,
    payoffImpossible: false,
    balanceSeries,
  };
}

/**
 * Aligns two payoff series onto a shared month axis (0..maxOffset).
 * After a series reaches payoff (0), later offsets stay at 0.
 */
export function alignPayoffSeries(
  baseline: PayoffBalancePoint[],
  withExtra: PayoffBalancePoint[],
): Array<{
  monthOffset: number;
  baselineBalanceCents: number;
  withExtraBalanceCents: number;
}> {
  const maxOffset = Math.max(
    baseline[baseline.length - 1]?.monthOffset ?? 0,
    withExtra[withExtra.length - 1]?.monthOffset ?? 0,
  );

  const baselineMap = new Map(
    baseline.map(point => [point.monthOffset, point.balanceCents]),
  );
  const withExtraMap = new Map(
    withExtra.map(point => [point.monthOffset, point.balanceCents]),
  );

  let lastBaseline = baseline[0]?.balanceCents ?? 0;
  let lastWithExtra = withExtra[0]?.balanceCents ?? 0;
  const points: Array<{
    monthOffset: number;
    baselineBalanceCents: number;
    withExtraBalanceCents: number;
  }> = [];

  for (let offset = 0; offset <= maxOffset; offset += 1) {
    if (baselineMap.has(offset)) {
      lastBaseline = baselineMap.get(offset)!;
    }
    if (withExtraMap.has(offset)) {
      lastWithExtra = withExtraMap.get(offset)!;
    }
    points.push({
      monthOffset: offset,
      baselineBalanceCents: lastBaseline,
      withExtraBalanceCents: lastWithExtra,
    });
  }

  return points;
}

type MutableDebt = {
  id: string;
  name: string;
  balanceCents: number;
  aprPercent: number;
  minPaymentCents: number;
};

/**
 * Simulate multi-debt payoff with a shared extra payment pool.
 * - current: each debt pays only its minimum (extra ignored)
 * - avalanche: mins on all + extra to highest APR; cleared mins roll into extra
 * - snowball: mins on all + extra to lowest balance; cleared mins roll into extra
 */
export function compareStrategies(
  debts: StrategyDebt[],
  extraCents: number,
): StrategyComparison[] {
  const normalizedExtra = Math.max(0, Math.round(extraCents));
  return [
    runCurrentStrategy(debts),
    runFocusedStrategy(debts, normalizedExtra, 'avalanche'),
    runFocusedStrategy(debts, normalizedExtra, 'snowball'),
  ];
}

function runCurrentStrategy(debts: StrategyDebt[]): StrategyComparison {
  const order = debts.map(d => d.id);
  if (debts.length === 0) {
    return {
      strategy: 'current',
      monthsToDebtFree: 0,
      totalInterestCents: 0,
      order: [],
      payoffImpossible: false,
    };
  }

  let monthsToDebtFree = 0;
  let totalInterestCents = 0;
  let payoffImpossible = false;

  for (const debt of debts) {
    const result = simulatePayoff(debt);
    if (result.payoffImpossible) {
      payoffImpossible = true;
    }
    monthsToDebtFree = Math.max(monthsToDebtFree, result.months);
    totalInterestCents += result.totalInterestCents;
  }

  return {
    strategy: 'current',
    monthsToDebtFree,
    totalInterestCents,
    order,
    payoffImpossible,
  };
}

function runFocusedStrategy(
  debts: StrategyDebt[],
  baseExtraCents: number,
  strategy: 'avalanche' | 'snowball',
): StrategyComparison {
  const priorityOrder =
    strategy === 'avalanche'
      ? sortAvalanche(debts).map(d => d.id)
      : sortSnowball(debts).map(d => d.id);

  if (debts.length === 0) {
    return {
      strategy,
      monthsToDebtFree: 0,
      totalInterestCents: 0,
      order: [],
      payoffImpossible: false,
    };
  }

  const state: MutableDebt[] = debts.map(d => ({
    id: d.id,
    name: d.name,
    balanceCents: Math.max(0, Math.round(d.balanceCents)),
    aprPercent: d.aprPercent,
    minPaymentCents: Math.max(0, Math.round(d.paymentCents)),
  }));

  let months = 0;
  let totalInterest = 0;
  const clearedOrder: string[] = [];

  while (months < DEFAULT_MAX_MONTHS) {
    const active = state.filter(d => d.balanceCents > 0);
    if (active.length === 0) {
      break;
    }

    for (const debt of active) {
      const interest = monthlyInterestCents(debt.balanceCents, debt.aprPercent);
      debt.balanceCents += interest;
      totalInterest += interest;
    }

    // Extra = base extra + mins of already-cleared debts (rolled from prior months)
    let extraPool =
      baseExtraCents +
      state
        .filter(d => d.balanceCents === 0)
        .reduce((sum, d) => sum + d.minPaymentCents, 0);

    // Pay minimums on debts that still have balance after interest
    for (const debt of state) {
      if (debt.balanceCents <= 0) {
        continue;
      }
      const pay = Math.min(debt.minPaymentCents, debt.balanceCents);
      debt.balanceCents -= pay;
      if (debt.balanceCents === 0) {
        clearedOrder.push(debt.id);
        // Unused portion of this month's min joins extra for the focus payment
        extraPool += debt.minPaymentCents - pay;
      }
    }

    if (extraPool > 0) {
      const target = pickTarget(state, strategy);
      if (target && target.balanceCents > 0) {
        const pay = Math.min(extraPool, target.balanceCents);
        target.balanceCents -= pay;
        if (target.balanceCents === 0) {
          clearedOrder.push(target.id);
        }
      }
    }

    months += 1;

    const stillActive = state.filter(d => d.balanceCents > 0);
    if (stillActive.length === 0) {
      break;
    }

    const rolledExtra =
      baseExtraCents +
      state
        .filter(d => d.balanceCents === 0)
        .reduce((sum, d) => sum + d.minPaymentCents, 0);

    const canProgress = stillActive.some(d => {
      const interest = monthlyInterestCents(d.balanceCents, d.aprPercent);
      const available = d.minPaymentCents + rolledExtra;
      return available > interest;
    });

    if (!canProgress) {
      return {
        strategy,
        monthsToDebtFree: months,
        totalInterestCents: totalInterest,
        order: [...clearedOrder, ...stillActive.map(d => d.id)],
        payoffImpossible: true,
      };
    }
  }

  const remaining = state.filter(d => d.balanceCents > 0);
  if (remaining.length > 0) {
    return {
      strategy,
      monthsToDebtFree: months,
      totalInterestCents: totalInterest,
      order: [...clearedOrder, ...remaining.map(d => d.id)],
      payoffImpossible: true,
    };
  }

  return {
    strategy,
    monthsToDebtFree: months,
    totalInterestCents: totalInterest,
    order: clearedOrder.length > 0 ? clearedOrder : priorityOrder,
    payoffImpossible: false,
  };
}

function sortAvalanche(debts: StrategyDebt[]): StrategyDebt[] {
  return [...debts].sort((a, b) => {
    if (b.aprPercent !== a.aprPercent) {
      return b.aprPercent - a.aprPercent;
    }
    return a.balanceCents - b.balanceCents;
  });
}

function sortSnowball(debts: StrategyDebt[]): StrategyDebt[] {
  return [...debts].sort((a, b) => {
    if (a.balanceCents !== b.balanceCents) {
      return a.balanceCents - b.balanceCents;
    }
    return b.aprPercent - a.aprPercent;
  });
}

function pickTarget(
  debts: MutableDebt[],
  strategy: 'avalanche' | 'snowball',
): MutableDebt | undefined {
  const active = debts.filter(d => d.balanceCents > 0);
  if (active.length === 0) {
    return undefined;
  }
  if (strategy === 'avalanche') {
    return [...active].sort((a, b) => {
      if (b.aprPercent !== a.aprPercent) {
        return b.aprPercent - a.aprPercent;
      }
      return a.balanceCents - b.balanceCents;
    })[0];
  }
  return [...active].sort((a, b) => {
    if (a.balanceCents !== b.balanceCents) {
      return a.balanceCents - b.balanceCents;
    }
    return b.aprPercent - a.aprPercent;
  })[0];
}
