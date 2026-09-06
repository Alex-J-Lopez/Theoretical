'use client';

import type { ReactNode } from 'react';

import type { BudgetSummary } from '@/lib/types';

import { Money } from '@/components/privacy/Money';
import { ProgressBar } from './ProgressBar';

type BudgetSummaryProps = {
  summary: BudgetSummary;
  /**
   * 'compact' renders the stat-card layout; 'hero' renders the hero cards
   * (Left to Assign / Total Budgeted with progress bar) — the budget-tab
   * look on mobile and desktop.
   */
  variant?: 'compact' | 'hero';
};

type SummaryCardProps = {
  label: string;
  amount: number;
  /** Privacy field the amount belongs to (for redaction). */
  field: 'balance' | 'spent' | 'budgeted';
  highlight?: boolean;
};

/** Single summary metric card. */
function SummaryCard({ label, amount, field, highlight }: SummaryCardProps) {
  return (
    <div className="flex flex-1 flex-col gap-1 rounded-xl bg-card px-3 py-3 md:px-4 md:py-4">
      <span className="text-xs text-muted md:text-sm">{label}</span>
      <Money
        value={amount}
        field={field}
        className={`text-base font-semibold tabular-nums md:text-xl ${highlight ? 'text-mint' : 'text-foreground'}`}
      />
    </div>
  );
}

/** Stacked stat cards (To budget / Budgeted / Spent + Income / Balance). */
function SummaryStack({ summary }: BudgetSummaryProps) {
  return (
    <div className="flex flex-col gap-2 md:gap-3">
      <div className="flex gap-2 md:flex-col">
        <SummaryCard label="To budget" amount={summary.toBudget} field="balance" highlight />
        <SummaryCard label="Budgeted" amount={summary.totalBudgeted} field="budgeted" />
        <SummaryCard label="Spent" amount={summary.totalSpent} field="spent" />
      </div>
      <div className="hidden gap-2 md:flex md:flex-col">
        <SummaryCard label="Income" amount={summary.totalIncome} field="balance" />
        <SummaryCard
          label="Envelope balance"
          amount={summary.totalBalance}
          field="balance"
          highlight={summary.totalBalance >= 0}
        />
      </div>
    </div>
  );
}

type HeroCardProps = {
  label: string;
  amount: number;
  /** Privacy field the amount belongs to (for redaction). */
  field: 'balance' | 'spent' | 'budgeted';
  children?: ReactNode;
};

/** Large mobile summary card: muted label, big mono amount, optional footer. */
function HeroCard({ label, amount, field, children }: HeroCardProps) {
  return (
    <div className="rounded-2xl bg-card p-4">
      <p className="text-sm text-muted">{label}</p>
      <Money
        value={amount}
        field={field}
        className="mt-1 font-mono text-3xl font-semibold tabular-nums text-foreground"
      />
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

  const spentRatio = summary.totalSpent / summary.totalBudgeted;

  return (
    <div className="flex flex-col gap-3">
      <HeroCard label="Left to Assign" amount={summary.toBudget} field="balance" />
      <HeroCard label="Total Budgeted" amount={(-1*summary.totalBudgeted)} field="budgeted">
        <div className="mt-2">
          <ProgressBar 
            value={spentRatio} 
            fillClassName={spentRatio > 1 ? 'bg-red-500' : spentRatio < 0 ? 'bg-negative' : 'bg-mint'}
          />
        </div>
        <div className="mt-3 flex items-end justify-between">
          <div>
            <p className="text-xs text-muted">Spent</p>
            <Money
              value={summary.totalSpent}
              field="spent"
              className="text-sm tabular-nums text-foreground"
            />
          </div>
          <div className="text-right">
            <p className="text-xs text-muted">Balance</p>
            <Money
              value={-1 * summary.totalBudgeted}
              field="balance"
              className={`text-sm tabular-nums ${(-1*summary.totalBudgeted) < 0 ? 'text-negative' : 'text-mint'}`}
            />
          </div>
        </div>
        
      </HeroCard>
    </div>
  );
}
