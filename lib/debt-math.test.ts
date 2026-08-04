import { describe, expect, it } from 'vitest';

import {
  alignPayoffSeries,
  compareStrategies,
  monthlyInterestCents,
  simulatePayoff,
  type StrategyDebt,
} from './debt-math';

describe('monthlyInterestCents', () => {
  it('returns 0 for zero balance or APR', () => {
    expect(monthlyInterestCents(10000, 0)).toBe(0);
    expect(monthlyInterestCents(0, 12)).toBe(0);
  });

  it('rounds monthly interest from APR', () => {
    // $10,000 at 12% → $100/month
    expect(monthlyInterestCents(1_000_000, 12)).toBe(10_000);
  });
});

describe('simulatePayoff', () => {
  it('returns zero months for zero balance', () => {
    expect(
      simulatePayoff({ balanceCents: 0, aprPercent: 5, paymentCents: 10_000 }),
    ).toEqual({
      months: 0,
      totalInterestCents: 0,
      totalPaidCents: 0,
      payoffImpossible: false,
      balanceSeries: [{ monthOffset: 0, balanceCents: 0 }],
    });
  });

  it('marks payoffImpossible when payment does not cover interest', () => {
    // $10,000 at 12% → $100 interest; $50 payment cannot cover
    const result = simulatePayoff({
      balanceCents: 1_000_000,
      aprPercent: 12,
      paymentCents: 5_000,
    });
    expect(result.payoffImpossible).toBe(true);
    expect(result.months).toBe(0);
    expect(result.balanceSeries).toEqual([
      { monthOffset: 0, balanceCents: 1_000_000 },
    ]);
  });

  it('pays off a zero-APR balance in exact months', () => {
    // $1,200 at $100/mo, 0% → 12 months
    const result = simulatePayoff({
      balanceCents: 120_000,
      aprPercent: 0,
      paymentCents: 10_000,
    });
    expect(result.payoffImpossible).toBe(false);
    expect(result.months).toBe(12);
    expect(result.totalInterestCents).toBe(0);
    expect(result.totalPaidCents).toBe(120_000);
    expect(result.balanceSeries[0]).toEqual({
      monthOffset: 0,
      balanceCents: 120_000,
    });
    expect(result.balanceSeries[result.balanceSeries.length - 1]).toEqual({
      monthOffset: 12,
      balanceCents: 0,
    });
    expect(result.balanceSeries).toHaveLength(13);
  });

  it('reduces months when payment increases (car-loan style)', () => {
    const base = simulatePayoff({
      balanceCents: 1_500_000, // $15,000
      aprPercent: 6.9,
      paymentCents: 30_000, // $300
    });
    const withExtra = simulatePayoff({
      balanceCents: 1_500_000,
      aprPercent: 6.9,
      paymentCents: 40_000, // $400
    });
    expect(base.payoffImpossible).toBe(false);
    expect(withExtra.payoffImpossible).toBe(false);
    expect(withExtra.months).toBeLessThan(base.months);
    expect(withExtra.totalInterestCents).toBeLessThan(base.totalInterestCents);
  });

  it('aligns series so with-extra stays at zero after payoff', () => {
    const base = simulatePayoff({
      balanceCents: 30_000,
      aprPercent: 0,
      paymentCents: 10_000,
    });
    const withExtra = simulatePayoff({
      balanceCents: 30_000,
      aprPercent: 0,
      paymentCents: 15_000,
    });
    const aligned = alignPayoffSeries(base.balanceSeries, withExtra.balanceSeries);
    expect(aligned[0]?.baselineBalanceCents).toBe(30_000);
    expect(aligned[aligned.length - 1]?.withExtraBalanceCents).toBe(0);
    expect(aligned[aligned.length - 1]?.baselineBalanceCents).toBe(0);
    expect(aligned.length).toBe(base.months + 1);
  });
});

describe('compareStrategies', () => {
  const debts: StrategyDebt[] = [
    {
      id: 'card',
      name: 'Credit Card',
      balanceCents: 200_000, // $2,000
      aprPercent: 22,
      paymentCents: 5_000, // $50
    },
    {
      id: 'loan',
      name: 'Car Loan',
      balanceCents: 500_000, // $5,000
      aprPercent: 6,
      paymentCents: 20_000, // $200
    },
  ];

  it('returns current, avalanche, and snowball rows', () => {
    const rows = compareStrategies(debts, 10_000);
    expect(rows.map(r => r.strategy)).toEqual([
      'current',
      'avalanche',
      'snowball',
    ]);
  });

  it('avalanche prioritizes highest APR first in payoff order', () => {
    const rows = compareStrategies(debts, 15_000);
    const avalanche = rows.find(r => r.strategy === 'avalanche')!;
    expect(avalanche.payoffImpossible).toBe(false);
    expect(avalanche.order[0]).toBe('card');
  });

  it('snowball prioritizes lowest balance first in payoff order', () => {
    const rows = compareStrategies(debts, 15_000);
    const snowball = rows.find(r => r.strategy === 'snowball')!;
    expect(snowball.payoffImpossible).toBe(false);
    expect(snowball.order[0]).toBe('card'); // smaller balance
  });

  it('extra payment reduces months vs current', () => {
    const rows = compareStrategies(debts, 20_000);
    const current = rows.find(r => r.strategy === 'current')!;
    const avalanche = rows.find(r => r.strategy === 'avalanche')!;
    expect(avalanche.monthsToDebtFree).toBeLessThanOrEqual(
      current.monthsToDebtFree,
    );
    expect(avalanche.totalInterestCents).toBeLessThanOrEqual(
      current.totalInterestCents,
    );
  });

  it('marks current impossible when a min payment cannot cover interest', () => {
    const bad: StrategyDebt[] = [
      {
        id: 'trap',
        name: 'Trap',
        balanceCents: 1_000_000,
        aprPercent: 12,
        paymentCents: 5_000,
      },
    ];
    const current = compareStrategies(bad, 0).find(r => r.strategy === 'current')!;
    expect(current.payoffImpossible).toBe(true);
  });
});
