'use client';

import type {
  EnvelopeComparison,
  EnvelopeProgress,
  SpendingPace,
} from '@/lib/types';

import { EnvelopeListRow } from '@/components/envelope/EnvelopeListRow';
import { Money } from '@/components/privacy/Money';

import { ProgressBar } from './ProgressBar';

/** Grid of mini progress bars for all envelopes. */
export function EnvelopeProgressGrid({ data }: { data: EnvelopeProgress }) {
  const top = [...data.envelopes]
    .sort((a, b) => b.percentUsed - a.percentUsed)
    .slice(0, 10);

  return (
    <div className="overflow-hidden rounded-xl bg-card">
      <h3 className="border-b border-border px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
        Envelope progress
      </h3>
      <div className="divide-y divide-border">
        {top.map(item => (
          <div key={item.id} className="flex flex-col gap-1.5 px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium text-foreground">
                {item.name}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted">
                {item.percentUsed}%
              </span>
            </div>
            <ProgressBar
              percent={item.percentUsed}
              variant={item.percentUsed > 100 ? 'negative' : 'mint'}
            />
            <p className="flex flex-wrap items-center gap-1 text-xs text-muted">
              <Money value={item.spent} field="spent" className="text-xs tabular-nums" />
              of
              <Money value={item.budgeted} field="budgeted" className="text-xs tabular-nums" />
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Side-by-side comparison of two envelopes. */
export function CompareEnvelopesCard({
  data,
}: {
  data: EnvelopeComparison;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">
        Comparison
      </p>
      <div className="grid grid-cols-2 gap-2">
        {[data.envelopeA, data.envelopeB].map(envelope => (
          <div
            key={envelope.id}
            className="overflow-hidden rounded-xl bg-card"
          >
            <div className="border-b border-border px-3 py-2">
              <p className="truncate text-sm font-medium text-foreground">
                {envelope.name}
              </p>
            </div>
            <div className="px-3 py-3">
              <p className="text-lg font-semibold tabular-nums text-foreground">
                <Money value={envelope.spent} field="spent" className="text-lg font-semibold tabular-nums" />
              </p>
              <p className="flex flex-wrap items-center gap-1 text-xs text-muted">
                of
                <Money value={envelope.budgeted} field="budgeted" className="text-xs tabular-nums" />
                budgeted
              </p>
              <div className="mt-2">
                <ProgressBar
                  percent={
                    envelope.budgeted > 0
                      ? Math.min(
                          100,
                          Math.round(
                            (envelope.spent / envelope.budgeted) * 100,
                          ),
                        )
                      : 0
                  }
                  variant={envelope.balance < 0 ? 'negative' : 'mint'}
                />
              </div>
              <p
                className={`mt-1 flex items-center gap-1 text-xs tabular-nums ${envelope.balance < 0 ? 'text-negative' : 'text-mint'}`}
              >
                <Money value={envelope.balance} field="balance" className="text-xs tabular-nums" />
                left
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Spending pace indicator for a single category. */
export function SpendingPaceCard({ data }: { data: SpendingPace }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-xl bg-card">
        <EnvelopeListRow envelope={data.envelope} />
      </div>
      <div
        className={`rounded-xl border px-4 py-3 ${data.onTrack ? 'border-mint/30 bg-mint/10' : 'border-negative/30 bg-negative/10'}`}
      >
        <p
          className={`text-sm font-medium ${data.onTrack ? 'text-mint' : 'text-negative'}`}
        >
          {data.onTrack ? 'On track' : 'Ahead of pace'}
        </p>
        <p className="mt-1 text-xs text-muted">
          Day {data.dayOfMonth} of {data.daysInMonth} ({data.percentThroughMonth}%
          through month) · {data.percentOfBudgetUsed}% of budget used
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <div>
            <p className="text-xs text-muted">Month progress</p>
            <ProgressBar percent={data.percentThroughMonth} variant="muted" />
          </div>
          <div>
            <p className="text-xs text-muted">Budget used</p>
            <ProgressBar
              percent={Math.min(100, data.percentOfBudgetUsed)}
              variant={data.onTrack ? 'mint' : 'negative'}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
