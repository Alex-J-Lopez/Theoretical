import { formatMoney } from '@/lib/money';
import type {
  CategorizationSuggestion,
  CoverOverspendingPreview,
  ReallocationPreview,
} from '@/lib/types';

/** Read-only preview of moving budget between envelopes. */
export function ReallocationPreviewCard({
  data,
}: {
  data: ReallocationPreview;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-border bg-card px-4 py-3">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">
          Preview · not applied
        </p>
        <p className="mt-2 text-sm font-medium text-foreground">
          Move {formatMoney(data.amount)} from{' '}
          <span className="text-negative">{data.fromEnvelope.name}</span> to{' '}
          <span className="text-mint">{data.toEnvelope.name}</span>
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-card px-3 py-3">
          <p className="text-xs text-muted">{data.fromEnvelope.name} after</p>
          <p className="text-sm tabular-nums text-foreground">
            {formatMoney(data.fromAfter.budgeted)} budgeted
          </p>
          <p
            className={`text-xs tabular-nums ${data.fromAfter.balance < 0 ? 'text-negative' : 'text-mint'}`}
          >
            {formatMoney(data.fromAfter.balance)} left
          </p>
        </div>
        <div className="rounded-xl bg-card px-3 py-3">
          <p className="text-xs text-muted">{data.toEnvelope.name} after</p>
          <p className="text-sm tabular-nums text-foreground">
            {formatMoney(data.toAfter.budgeted)} budgeted
          </p>
          <p className="text-xs tabular-nums text-mint">
            {formatMoney(data.toAfter.balance)} left
          </p>
        </div>
      </div>
    </div>
  );
}

/** Read-only preview of covering overspending from to-budget. */
export function CoverOverspendingPreviewCard({
  data,
}: {
  data: CoverOverspendingPreview;
}) {
  if (data.amountNeeded === 0) {
    return (
      <div className="rounded-xl border border-mint/30 bg-mint/10 px-4 py-3">
        <p className="text-sm text-mint">
          {data.envelope.name} is not overspent.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-border bg-card px-4 py-3">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">
          Preview · not applied
        </p>
        <p className="mt-2 text-sm text-foreground">
          Cover {formatMoney(data.amountNeeded)} overspending in{' '}
          <span className="font-medium">{data.envelope.name}</span> from to-budget
        </p>
      </div>
      <div
        className={`rounded-xl border px-4 py-3 ${data.canCover ? 'border-mint/30 bg-mint/10' : 'border-negative/30 bg-negative/10'}`}
      >
        <p
          className={`text-sm font-medium ${data.canCover ? 'text-mint' : 'text-negative'}`}
        >
          {data.canCover
            ? 'Enough to-budget to cover'
            : 'Not enough to-budget to cover'}
        </p>
        <p className="mt-1 text-xs text-muted">
          To-budget: {formatMoney(data.toBudget)} →{' '}
          {formatMoney(data.toBudgetAfter)} after
        </p>
      </div>
    </div>
  );
}

const confidenceStyles = {
  high: 'bg-mint/15 text-mint',
  medium: 'bg-amber-500/15 text-amber-700',
  low: 'bg-muted/20 text-muted',
  none: 'bg-border/50 text-muted',
};

/** Category suggestion for a payee based on history. */
export function CategorizationSuggestionCard({
  data,
}: {
  data: CategorizationSuggestion;
}) {
  return (
    <div className="rounded-xl bg-card px-4 py-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">
        Categorization suggestion
      </p>
      <p className="mt-2 text-sm font-medium text-foreground">{data.payee}</p>
      {data.suggestedCategory ? (
        <>
          <div className="mt-3 flex items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${confidenceStyles[data.confidence]}`}
            >
              {data.confidence}
            </span>
            <span className="rounded-lg bg-mint/10 px-3 py-1 text-sm font-medium text-mint">
              {data.suggestedCategory}
            </span>
          </div>
          <p className="mt-2 text-xs text-muted">{data.message}</p>
        </>
      ) : (
        <p className="mt-2 text-sm text-muted">{data.message}</p>
      )}
    </div>
  );
}
