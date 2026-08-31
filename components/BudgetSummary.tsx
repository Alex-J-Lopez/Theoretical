import type { ReactNode } from 'react';

import { formatMoney } from '@/lib/money';
import type { BudgetSummary } from '@/lib/types';

import { ProgressBar } from './ProgressBar';

type BudgetSummaryProps = {
  summary: BudgetSummary;
  /**
   * 'compact' renders the stat-card layout; 'hero' renders the mobile hero
   * cards (Left to Assign / Total Budgeted with progress bar) and falls back
   * to the stacked stat cards on wide screens.
   */
  variant?: 'compact' | 'hero';
};

type SummaryCardProps = {
  label: string;
  amount: number;
  highlight?: boolean;
};

/** Single summary metric card. */
function SummaryCard({ label, amount, highlight }: SummaryCardProps) {
  return (
    <div className="flex flex-1 flex-col gap-1 rounded-xl bg-card px-3 py-3 md:px-4 md:py-4">
      <span className="text-xs text-muted md:text-sm">{label}</span>
      <span
        className={`text-base font-semibold tabular-nums md:text-xl ${highlight ? 'text-mint' : 'text-foreground'}`}
      >
        {formatMoney(amount)}
      </span>
    </div>
  );
}

/** Stacked stat cards (To budget / Budgeted / Spent + Income / Balance). */
function SummaryStack({ summary }: BudgetSummaryProps) {
  return (
    <div className="flex flex-col gap-2 md:gap-3">
      <div className="flex gap-2 md:flex-col">
        <SummaryCard label="To budget" amount={summary.toBudget} highlight />
        <SummaryCard label="Budgeted" amount={summary.totalBudgeted} />
        <SummaryCard label="Spent" amount={summary.totalSpent} />
      </div>
      <div className="hidden gap-2 md:flex md:flex-col">
        <SummaryCard label="Income" amount={summary.totalIncome} />
        <SummaryCard
          label="Envelope balance"
          amount={summary.totalBalance}
          highlight={summary.totalBalance >= 0}
        />
      </div>
    </div>
  );
}

type HeroCardProps = {
  label: string;
  amount: number;
  children?: ReactNode;
};

/** Large mobile summary card: muted label, big mono amount, optional footer. */
function HeroCard({ label, amount, children }: HeroCardProps) {
  return (
    <div className="rounded-2xl bg-card p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-mono text-3xl font-semibold tabular-nums text-foreground">
        {formatMoney(amount)}
      </p>
      {children}
    </div>
  );
}

/** To budget, budgeted, and spent summary cards for the current month. */
export function BudgetSummaryCards({
  summary,
  variant = 'compact',
}: BudgetSummaryProps) {
  if (variant !== 'hero') {
    return <SummaryStack summary={summary} />;
  }

  const spentRatio =
    summary.totalBudgeted > 0 ? summary.totalSpent / summary.totalBudgeted : 0;

  return (
    <>
      <div className="flex flex-col gap-3 md:hidden">
        <HeroCard label="Left to Assign" amount={summary.toBudget} />
        <HeroCard label="Total Budgeted" amount={summary.totalBudgeted}>
          <div className="mt-3 flex items-end justify-between">
            <div>
              <p className="text-xs text-muted">Total Spent</p>
              <p className="text-sm tabular-nums text-foreground">
                {formatMoney(summary.totalSpent)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted">Remaining</p>
              <p
                className={`text-sm tabular-nums ${summary.totalBalance < 0 ? 'text-negative' : 'text-mint'}`}
              >
                {formatMoney(summary.totalBalance)}
              </p>
            </div>
          </div>
          <div className="mt-2">
            <ProgressBar value={spentRatio} />
          </div>
        </HeroCard>
      </div>

      <div className="hidden md:block">
        <SummaryStack summary={summary} />
      </div>
    </>
  );
}
