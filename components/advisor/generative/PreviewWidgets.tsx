'use client';

import { useRef, useState } from 'react';

import { formatMoney } from '@/lib/money';
import type {
  CoverOverspendingPreview,
  CategorizationSuggestion,
  ReallocationPreview,
} from '@/lib/types';

import { Money } from '@/components/privacy/Money';

import type { CategorizationReviewCallbacks } from './CategorizationWidgets';

type ApplyState = 'idle' | 'applying' | 'done' | 'cancelled' | 'error';

/** Preview + confirm for moving budget between envelopes. */
export function ReallocationPreviewCard({
  data,
  callbacks,
}: {
  data: ReallocationPreview;
  callbacks?: CategorizationReviewCallbacks;
}) {
  const [state, setState] = useState<ApplyState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [bumped, setBumped] = useState(false);
  const inFlight = useRef(false);

  async function confirm() {
    if (inFlight.current || state === 'applying' || state === 'done') {
      return;
    }
    inFlight.current = true;
    setState('applying');
    setError(null);
    try {
      const response = await fetch('/api/budget/reallocate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromCategoryId: data.fromEnvelope.id,
          toCategoryId: data.toEnvelope.id,
          amountCents: data.amount,
          month: data.month,
          fromBudgetedAfter: data.fromAfter.budgeted,
          toBudgetedAfter: data.toAfter.budgeted,
        }),
      });
      const payload = (await response.json()) as {
        error?: string;
        plannedPaymentBumped?: boolean;
      };
      if (!response.ok) {
        throw new Error(payload.error ?? 'Failed to apply reallocation');
      }
      setBumped(Boolean(payload.plannedPaymentBumped));
      setState('done');
      callbacks?.onSendMessage(
        `I confirmed moving ${formatMoney(data.amount)} from ${data.fromEnvelope.name} to ${data.toEnvelope.name}.`,
      );
    } catch (err) {
      setState('error');
      setError(err instanceof Error ? err.message : 'Apply failed');
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-border bg-card px-4 py-3">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">
          {state === 'done' ? 'Applied' : 'Preview · confirm to apply'}
        </p>
        <p className="mt-2 flex flex-wrap items-center gap-1 text-sm font-medium text-foreground">
          Move
          <Money value={data.amount} field="budgeted" className="text-sm tabular-nums" />
          from{' '}
          <span className="text-negative">{data.fromEnvelope.name}</span> to{' '}
          <span className="text-mint">{data.toEnvelope.name}</span>
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-card px-3 py-3">
          <p className="text-xs text-muted">{data.fromEnvelope.name} after</p>
          <p className="flex items-center gap-1 text-sm tabular-nums text-foreground">
            <Money value={data.fromAfter.budgeted} field="budgeted" className="text-sm tabular-nums" />
            budgeted
          </p>
          <p
            className={`flex items-center gap-1 text-xs tabular-nums ${data.fromAfter.balance < 0 ? 'text-negative' : 'text-mint'}`}
          >
            <Money value={data.fromAfter.balance} field="balance" className="text-xs tabular-nums" />
            left
          </p>
        </div>
        <div className="rounded-xl bg-card px-3 py-3">
          <p className="text-xs text-muted">{data.toEnvelope.name} after</p>
          <p className="flex items-center gap-1 text-sm tabular-nums text-foreground">
            <Money value={data.toAfter.budgeted} field="budgeted" className="text-sm tabular-nums" />
            budgeted
          </p>
          <p className="flex items-center gap-1 text-xs tabular-nums text-mint">
            <Money value={data.toAfter.balance} field="balance" className="text-xs tabular-nums" />
            left
          </p>
        </div>
      </div>
      {state === 'done' && bumped ? (
        <p className="text-xs text-mint">
          Updated stored debt planned payment for this envelope.
        </p>
      ) : null}
      {error ? <p className="text-xs text-negative">{error}</p> : null}
      {state === 'cancelled' ? (
        <p className="text-xs text-muted">Cancelled — no changes applied.</p>
      ) : null}
      {state === 'idle' || state === 'error' ? (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void confirm()}
            className="rounded-lg bg-mint px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
          >
            Confirm
          </button>
          <button
            type="button"
            onClick={() => {
              setState('cancelled');
              callbacks?.onSendMessage(
                `I cancelled the reallocation of ${formatMoney(data.amount)} from ${data.fromEnvelope.name} to ${data.toEnvelope.name}.`,
              );
            }}
            className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-muted"
          >
            Cancel
          </button>
        </div>
      ) : null}
      {state === 'applying' ? (
        <p className="text-xs text-muted">Applying…</p>
      ) : null}
    </div>
  );
}

/** Preview + confirm for covering overspending from to-budget. */
export function CoverOverspendingPreviewCard({
  data,
  callbacks,
}: {
  data: CoverOverspendingPreview;
  callbacks?: CategorizationReviewCallbacks;
}) {
  const [state, setState] = useState<ApplyState>('idle');
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  if (data.amountNeeded === 0) {
    return (
      <div className="rounded-xl border border-mint/30 bg-mint/10 px-4 py-3">
        <p className="text-sm text-mint">
          {data.envelope.name} is not overspent.
        </p>
      </div>
    );
  }

  async function confirm() {
    if (inFlight.current || state === 'applying' || state === 'done') {
      return;
    }
    inFlight.current = true;
    setState('applying');
    setError(null);
    try {
      const response = await fetch('/api/budget/cover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categoryId: data.envelope.id,
          month: data.month,
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? 'Failed to apply cover');
      }
      setState('done');
      callbacks?.onSendMessage(
        `I confirmed covering ${formatMoney(data.amountNeeded)} overspending in ${data.envelope.name}.`,
      );
    } catch (err) {
      setState('error');
      setError(err instanceof Error ? err.message : 'Apply failed');
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-border bg-card px-4 py-3">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">
          {state === 'done' ? 'Applied' : 'Preview · confirm to apply'}
        </p>
        <p className="mt-2 flex flex-wrap items-center gap-1 text-sm text-foreground">
          Cover
          <Money value={data.amountNeeded} field="spent" className="text-sm tabular-nums" />
          overspending in{' '}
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
        <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-muted">
          To-budget:
          <Money value={data.toBudget} field="balance" className="text-xs tabular-nums" />
          →
          <Money value={data.toBudgetAfter} field="balance" className="text-xs tabular-nums" />
          after
        </p>
      </div>
      {error ? <p className="text-xs text-negative">{error}</p> : null}
      {state === 'cancelled' ? (
        <p className="text-xs text-muted">Cancelled — no changes applied.</p>
      ) : null}
      {data.canCover && (state === 'idle' || state === 'error') ? (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void confirm()}
            className="rounded-lg bg-mint px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
          >
            Confirm
          </button>
          <button
            type="button"
            onClick={() => {
              setState('cancelled');
              callbacks?.onSendMessage(
                `I cancelled covering overspending in ${data.envelope.name}.`,
              );
            }}
            className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-muted"
          >
            Cancel
          </button>
        </div>
      ) : null}
      {state === 'applying' ? (
        <p className="text-xs text-muted">Applying…</p>
      ) : null}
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
