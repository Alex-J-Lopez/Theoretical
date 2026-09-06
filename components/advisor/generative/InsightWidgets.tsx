'use client';

import { formatMonthLabel } from '@/lib/month';
import type { BudgetDigest, CategoryMonthChange, MonthComparison } from '@/lib/types';
import type { PrivacyField } from '@/lib/privacy';

import { Money } from '@/components/privacy/Money';
import { ProgressBar } from './ProgressBar';

type DeltaBadgeProps = {
  delta: number;
  /** Privacy field the delta belongs to (drives redaction). */
  field: PrivacyField;
  /** When true, a positive delta is good (e.g. income, net). */
  invertColors?: boolean;
};

/** Small pill showing a signed change amount. */
function DeltaBadge({ delta, field, invertColors = false }: DeltaBadgeProps) {
  if (delta === 0) {
    return <span className="text-xs text-muted">No change</span>;
  }

  const isPositive = delta > 0;
  const isGood = invertColors ? isPositive : !isPositive;
  const sign = isPositive ? '+' : '−';

  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-medium tabular-nums ${isGood ? 'text-mint' : 'text-negative'}`}
    >
      {sign}
      <Money value={Math.abs(delta)} field={field} className="text-xs font-medium tabular-nums" />
    </span>
  );
}

/** Summary row for a month-over-month metric. */
function ComparisonMetricRow({
  label,
  metric,
  field,
  invertColors = false,
}: {
  label: string;
  metric: MonthComparison['totalSpent'];
  field: PrivacyField;
  invertColors?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <p className="text-sm text-foreground">{label}</p>
        <p className="flex flex-wrap items-center gap-1 text-xs text-muted tabular-nums">
          <Money value={metric.valueA} field={field} className="text-xs tabular-nums" />
          vs
          <Money value={metric.valueB} field={field} className="text-xs tabular-nums" />
        </p>
      </div>
      <DeltaBadge delta={metric.delta} field={field} invertColors={invertColors} />
    </div>
  );
}

/** Category row showing spending change between two months. */
function CategoryChangeRow({ change }: { change: CategoryMonthChange }) {
  const isIncrease = change.delta > 0;

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-sm text-foreground">{change.name}</p>
        <p className="flex flex-wrap items-center gap-1 text-xs text-muted tabular-nums">
          <Money value={change.spentA} field="spent" className="text-xs tabular-nums" />
          vs
          <Money value={change.spentB} field="spent" className="text-xs tabular-nums" />
        </p>
      </div>
      <div className="shrink-0 text-right">
        <DeltaBadge delta={change.delta} field="spent" />
        {change.percentChange !== null && (
          <p
            className={`mt-0.5 text-xs tabular-nums ${isIncrease ? 'text-negative' : 'text-mint'}`}
          >
            {isIncrease ? '+' : ''}
            {change.percentChange}%
          </p>
        )}
      </div>
    </div>
  );
}

/** Month-over-month comparison card for compareMonths tool output. */
export function MonthComparisonCard({ data }: { data: MonthComparison }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl bg-card px-4 py-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          Month comparison
        </p>
        <p className="mt-1 text-sm font-medium text-foreground">
          {formatMonthLabel(data.monthA)} vs {formatMonthLabel(data.monthB)}
        </p>
        <div className="mt-3 divide-y divide-border">
          <ComparisonMetricRow label="Total spent" metric={data.totalSpent} field="spent" />
          <ComparisonMetricRow
            label="Total income"
            metric={data.totalIncome}
            field="balance"
            invertColors
          />
          <ComparisonMetricRow label="Total budgeted" metric={data.totalBudgeted} field="budgeted" />
          <ComparisonMetricRow label="Net" metric={data.net} field="balance" invertColors />
        </div>
      </div>

      {data.topChanges.length > 0 && (
        <div className="overflow-hidden rounded-xl bg-card">
          <h3 className="border-b border-border px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
            Biggest category changes
          </h3>
          <div className="divide-y divide-border">
            {data.topChanges.map(change => (
              <CategoryChangeRow key={change.name} change={change} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Composite month-at-a-glance digest for getBudgetDigest tool output. */
export function BudgetDigestCard({ data }: { data: BudgetDigest }) {
  const statusStyles = {
    healthy: 'border-mint/30 bg-mint/10 text-mint',
    warning: 'border-amber-500/30 bg-amber-500/10 text-amber-700',
    critical: 'border-negative/30 bg-negative/10 text-negative',
  };

  const incomeMax = Math.max(
    data.incomeVsExpenses.income,
    data.incomeVsExpenses.expenses,
    1,
  );

  return (
    <div className="flex flex-col gap-3">
      <div className={`rounded-xl border px-4 py-4 ${statusStyles[data.health.status]}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide">
              {data.health.status}
            </p>
            <p className="mt-1 text-sm font-medium text-foreground">
              {data.health.verdict}
            </p>
          </div>
          <p className="shrink-0 text-xs text-muted">
            {formatMonthLabel(data.month)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-card px-3 py-3">
          <p className="text-xs text-muted">To budget</p>
          <p
            className={`mt-1 text-lg font-semibold tabular-nums ${data.toBudget.toBudget < 0 ? 'text-negative' : data.toBudget.isZeroBased ? 'text-mint' : 'text-foreground'}`}
          >
            <Money value={data.toBudget.toBudget} field="balance" className="text-lg font-semibold tabular-nums" />
          </p>
        </div>
        <div className="rounded-xl bg-card px-3 py-3">
          <p className="text-xs text-muted">Overspending</p>
          {data.overspending.count === 0 ? (
            <p className="mt-1 text-lg font-semibold text-mint">None</p>
          ) : (
            <>
              <p className="mt-1 text-lg font-semibold tabular-nums text-negative">
                <Money value={data.overspending.totalOver} field="spent" className="text-lg font-semibold tabular-nums" />
              </p>
              <p className="text-xs text-muted">
                {data.overspending.count} envelope
                {data.overspending.count === 1 ? '' : 's'}
              </p>
            </>
          )}
        </div>
      </div>

      {data.overspending.topEnvelopes.length > 0 && (
        <div className="overflow-hidden rounded-xl bg-card">
          <h3 className="border-b border-border px-4 py-2 text-xs font-semibold uppercase tracking-wide text-negative">
            Most overspent
          </h3>
          <div className="divide-y divide-border">
            {data.overspending.topEnvelopes.map(envelope => (
              <div
                key={envelope.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <span className="truncate text-sm text-foreground">
                  {envelope.name}
                </span>
                <span className="shrink-0 text-sm tabular-nums text-negative">
                  <Money value={envelope.balance} field="balance" className="text-sm tabular-nums" />
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl bg-card px-4 py-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
          Income vs expenses
        </h3>
        <div className="mt-3 flex flex-col gap-3">
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-mint">Income</span>
              <span className="tabular-nums text-foreground">
                <Money value={data.incomeVsExpenses.income} field="balance" className="text-xs tabular-nums" />
              </span>
            </div>
            <ProgressBar
              percent={Math.round((data.incomeVsExpenses.income / incomeMax) * 100)}
              variant="mint"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-foreground">Expenses</span>
              <span className="tabular-nums text-foreground">
                <Money value={data.incomeVsExpenses.expenses} field="spent" className="text-xs tabular-nums" />
              </span>
            </div>
            <ProgressBar
              percent={Math.round(
                (data.incomeVsExpenses.expenses / incomeMax) * 100,
              )}
              variant="muted"
            />
          </div>
        </div>
        <p
          className={`mt-3 flex items-center gap-1 text-sm font-semibold tabular-nums ${data.incomeVsExpenses.net >= 0 ? 'text-mint' : 'text-negative'}`}
        >
          Net
          <Money value={data.incomeVsExpenses.net} field="balance" className="text-sm font-semibold tabular-nums" />
        </p>
      </div>

      {data.topCategories.length > 0 && (
        <div className="overflow-hidden rounded-xl bg-card">
          <h3 className="border-b border-border px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
            Top spending
          </h3>
          <div className="divide-y divide-border">
            {data.topCategories.map(category => (
              <div
                key={category.name}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-muted">
                    #{category.rank}
                  </span>
                  <span className="text-sm text-foreground">{category.name}</span>
                </div>
                <div className="text-right">
                  <p className="text-sm tabular-nums text-foreground">
                    <Money value={category.spent} field="spent" className="text-sm tabular-nums" />
                  </p>
                  <p className="text-xs text-muted">{category.percentOfTotal}%</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
