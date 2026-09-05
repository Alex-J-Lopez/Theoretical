'use client';

import type { BudgetData } from '@/lib/types';

import { BudgetSummaryCards } from '@/components/BudgetSummary';
import { EnvelopeListRow } from '@/components/envelope/EnvelopeListRow';
import { Money } from '@/components/privacy/Money';

/** Renders getBudgetOverview tool output with summary cards and envelope lists. */
export function BudgetOverviewResult({ data }: { data: BudgetData }) {
  const overspent = data.envelopes.filter(envelope => envelope.balance < 0);

  return (
    <div className="flex flex-col gap-3">
      <BudgetSummaryCards summary={data.summary} />
      {overspent.length > 0 && (
        <div className="overflow-hidden rounded-xl bg-card">
          <h3 className="border-b border-border px-4 py-2 text-xs font-semibold uppercase tracking-wide text-negative">
            Overspent
          </h3>
          <div className="divide-y divide-border">
            {overspent.map(envelope => (
              <EnvelopeListRow key={envelope.id} envelope={envelope} />
            ))}
          </div>
        </div>
      )}
      <div className="overflow-hidden rounded-xl bg-card">
        <h3 className="border-b border-border px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
          Envelopes
        </h3>
        <div className="divide-y divide-border">
          {data.envelopes.slice(0, 8).map(envelope => (
            <EnvelopeListRow key={envelope.id} envelope={envelope} />
          ))}
        </div>
        {data.envelopes.length > 8 && (
          <p className="px-4 py-2 text-xs text-muted">
            +{data.envelopes.length - 8} more envelopes
          </p>
        )}
      </div>
    </div>
  );
}

/** Renders getEnvelopeStatus tool output as an envelope row or name suggestions. */
export function EnvelopeStatusResult({
  result,
}: {
  result: import('@/lib/types').EnvelopeLookupResult;
}) {
  if (result.found) {
    return (
      <div className="overflow-hidden rounded-xl bg-card">
        <EnvelopeListRow envelope={result.envelope} />
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <p className="text-sm text-foreground">{result.error}</p>
      {result.suggestions.length > 0 && (
        <p className="mt-2 text-xs text-muted">
          Did you mean: {result.suggestions.join(', ')}?
        </p>
      )}
    </div>
  );
}

/** Generic error card for tool failures or lookup errors. */
export function ErrorCard({
  message,
  suggestions,
}: {
  message: string;
  suggestions?: string[];
}) {
  return (
    <div className="rounded-xl border border-negative/30 bg-negative/10 px-4 py-3">
      <p className="text-sm text-negative">{message}</p>
      {suggestions && suggestions.length > 0 && (
        <p className="mt-2 text-xs text-muted">
          Did you mean: {suggestions.join(', ')}?
        </p>
      )}
    </div>
  );
}

/** Hero card for overspending summary. */
export function OverspendingAlert({
  data,
}: {
  data: import('@/lib/types').OverspendingSummary;
}) {
  if (data.count === 0) {
    return (
      <div className="rounded-xl border border-mint/30 bg-mint/10 px-4 py-4">
        <p className="text-sm font-medium text-mint">No overspending</p>
        <p className="mt-1 text-xs text-muted">
          All envelopes are within budget this month.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-negative/30 bg-negative/10 px-4 py-4">
        <p className="text-xs font-medium uppercase tracking-wide text-negative">
          Overspending
        </p>
        <Money
          value={data.totalOver}
          field="spent"
          className="mt-1 text-2xl font-semibold tabular-nums text-negative"
        />
        <p className="mt-1 text-sm text-muted">
          {data.count} envelope{data.count === 1 ? '' : 's'} over budget
        </p>
      </div>
      <div className="overflow-hidden rounded-xl bg-card">
        <div className="divide-y divide-border">
          {data.envelopes.map(envelope => (
            <EnvelopeListRow key={envelope.id} envelope={envelope} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Gauge showing to-budget remaining for zero-based budgeting. */
export function ToBudgetGauge({
  data,
}: {
  data: import('@/lib/types').ToBudgetStatus;
}) {
  const isNegative = data.toBudget < 0;

  return (
    <div className="rounded-xl bg-card px-4 py-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">
        To budget
      </p>
      <Money
        value={data.toBudget}
        field="balance"
        className={`mt-1 text-2xl font-semibold tabular-nums ${isNegative ? 'text-negative' : data.isZeroBased ? 'text-mint' : 'text-foreground'}`}
      />
      <p className="mt-2 text-sm text-muted">
        {data.isZeroBased
          ? 'Every dollar is assigned — zero-based budget complete.'
          : isNegative
            ? 'You have budgeted more than available income.'
            : 'Dollars still waiting to be assigned to envelopes.'}
      </p>
    </div>
  );
}

/** Budget health status badge with verdict. */
export function BudgetHealthBadge({
  data,
}: {
  data: import('@/lib/types').BudgetHealth;
}) {
  const statusStyles = {
    healthy: 'border-mint/30 bg-mint/10 text-mint',
    warning: 'border-amber-500/30 bg-amber-500/10 text-amber-700',
    critical: 'border-negative/30 bg-negative/10 text-negative',
  };

  return (
    <div className={`rounded-xl border px-4 py-4 ${statusStyles[data.status]}`}>
      <span className="text-xs font-semibold uppercase tracking-wide">
        {data.status}
      </span>
      <p className="mt-2 text-sm font-medium text-foreground">{data.verdict}</p>
      <div className="mt-3 flex gap-4 text-xs text-muted">
        <span>{data.overspentCount} overspent</span>
        <span>{data.percentEnvelopesOver}% of envelopes</span>
        <span className="flex items-center gap-1">
          <Money value={data.toBudget} field="balance" className="text-xs tabular-nums" />
          to budget
        </span>
      </div>
    </div>
  );
}
