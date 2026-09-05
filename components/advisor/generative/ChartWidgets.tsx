'use client';

import type {
  BudgetUtilization,
  IncomeVsExpenses,
  SpendingBreakdown,
} from '@/lib/types';

import { Money } from '@/components/privacy/Money';
import { ProgressBar } from './ProgressBar';

const SEGMENT_COLORS = [
  'bg-mint',
  'bg-emerald-600',
  'bg-teal-600',
  'bg-cyan-600',
  'bg-sky-600',
  'bg-muted',
];

/** Horizontal stacked bar spending breakdown by category. */
export function SpendingBreakdownChart({ data }: { data: SpendingBreakdown }) {
  if (data.segments.length === 0) {
    return <p className="text-sm text-muted">No spending to break down.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-4 w-full overflow-hidden rounded-full">
        {data.segments.map((segment, index) => (
          <div
            key={segment.name}
            className={`${SEGMENT_COLORS[index % SEGMENT_COLORS.length]} h-full`}
            style={{ width: `${segment.percent}%` }}
            title={`${segment.name}: ${segment.percent}%`}
          />
        ))}
      </div>
      <div className="overflow-hidden rounded-xl bg-card">
        <h3 className="flex items-center gap-1 border-b border-border px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
          Spending breakdown ·{' '}
          <Money value={data.totalSpent} field="spent" className="text-xs tabular-nums" />
        </h3>
        <div className="divide-y divide-border">
          {data.segments.map((segment, index) => (
            <div
              key={segment.name}
              className="flex items-center justify-between gap-3 px-4 py-2.5"
            >
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${SEGMENT_COLORS[index % SEGMENT_COLORS.length]}`}
                />
                <span className="text-sm text-foreground">{segment.name}</span>
              </div>
              <div className="text-right">
                <Money
                  value={segment.spent}
                  field="spent"
                  className="text-sm tabular-nums text-foreground"
                />
                <p className="text-xs text-muted">{segment.percent}%</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Income vs expenses comparison bars. */
export function IncomeVsExpensesBar({ data }: { data: IncomeVsExpenses }) {
  const max = Math.max(data.income, data.expenses, 1);

  return (
    <div className="rounded-xl bg-card px-4 py-4">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
        Income vs expenses
      </h3>
      <div className="mt-4 flex flex-col gap-4">
        <div>
          <div className="mb-1 flex justify-between text-sm">
            <span className="text-mint">Income</span>
            <Money
              value={data.income}
              field="balance"
              className="tabular-nums text-foreground"
            />
          </div>
          <ProgressBar
            percent={Math.round((data.income / max) * 100)}
            variant="mint"
          />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-sm">
            <span className="text-foreground">Expenses</span>
            <Money
              value={data.expenses}
              field="spent"
              className="tabular-nums text-foreground"
            />
          </div>
          <ProgressBar
            percent={Math.round((data.expenses / max) * 100)}
            variant="muted"
          />
        </div>
      </div>
      <div className="mt-4 border-t border-border pt-3">
        <p className="text-xs text-muted">Net</p>
        <Money
          value={data.net}
          field="balance"
          className={`text-lg font-semibold tabular-nums ${data.net >= 0 ? 'text-mint' : 'text-negative'}`}
        />
      </div>
    </div>
  );
}

/** Budget utilization — spent vs remaining. */
export function BudgetUtilizationBar({ data }: { data: BudgetUtilization }) {
  return (
    <div className="rounded-xl bg-card px-4 py-4">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
        Budget utilization
      </h3>
      <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
        {data.percentSpent}%
      </p>
      <p className="text-sm text-muted">of budget spent</p>
      <div className="mt-3">
        <ProgressBar percent={data.percentSpent} variant="mint" />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div>
          <p className="text-xs text-muted">Budgeted</p>
          <Money
            value={data.budgeted}
            field="budgeted"
            className="text-sm font-medium tabular-nums"
          />
        </div>
        <div>
          <p className="text-xs text-muted">Spent</p>
          <Money
            value={data.spent}
            field="spent"
            className="text-sm font-medium tabular-nums"
          />
        </div>
        <div>
          <p className="text-xs text-muted">Remaining</p>
          <Money
            value={data.remaining}
            field="balance"
            className={`text-sm font-medium tabular-nums ${data.remaining < 0 ? 'text-negative' : 'text-mint'}`}
          />
        </div>
      </div>
    </div>
  );
}
