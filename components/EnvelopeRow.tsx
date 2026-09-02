'use client';

import { formatMoney } from '@/lib/money';
import type { Envelope } from '@/lib/types';

import { EnvelopeIconChip } from './EnvelopeIconChip';
import { ProgressBar } from './ProgressBar';

type EnvelopeRowProps = {
  envelope: Envelope;
  /**
   * 'row' renders the compact list row (chat / generative widgets); 'card'
   * renders the budget-tab card with icon chip and progress bar.
   */
  variant?: 'row' | 'card';
};

/** Compact single-row envelope layout used in chat and list contexts. */
function EnvelopeRowView({ envelope }: EnvelopeRowProps) {
  const isOverspent = envelope.balance < 0;

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">
          {envelope.name}
        </p>
        <p className="text-xs text-muted">
          {formatMoney(envelope.spent)} spent
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm font-medium tabular-nums text-foreground">
          {formatMoney(envelope.budgeted)} budgeted
        </p>
        <p
          className={`text-xs tabular-nums ${isOverspent ? 'text-negative' : 'text-mint'}`}
        >
          {formatMoney(envelope.balance)} balance
        </p>
      </div>
    </div>
  );
}

/** Card-style envelope layout for the budget tab: icon, bar, spent/left. */
function EnvelopeCardView({ envelope }: EnvelopeRowProps) {
  const isOverspent = envelope.balance < 0;
  const usedRatio = (-1*envelope.spent) / envelope.budgeted;
  return (
    <div
      className={`rounded-2xl p-4 ${isOverspent ? 'bg-negative/5' : 'bg-card'}`}
    >
      <div className="flex items-center gap-3">
        <EnvelopeIconChip groupName={envelope.groupName} />
        <p className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
          {envelope.name}
        </p>
        <p className="shrink-0 font-mono text-sm font-medium tabular-nums text-foreground">
          Budgeted: {formatMoney(envelope.budgeted)}
        </p>
      </div>

      {!Number.isNaN(usedRatio) && (<div className="mt-3">
        <ProgressBar
          value={usedRatio}
          fillClassName={envelope.balance === 0? 'bg-blue-500' : isOverspent ? 'bg-negative' : 'bg-mint'}
          className="h-1"
        />
      </div>)}

      <div className="mt-2 flex items-center justify-between">
        <p className="text-xs text-muted">
          Spent: {formatMoney(envelope.spent)}
        </p>
        <p
          className={`text-xs tabular-nums ${isOverspent ? 'text-negative' : 'text-mint'}`}
        >
          Balance: {formatMoney(envelope.balance)}
        </p>
      </div>
    </div>
  );
}

/** Single envelope showing budgeted, spent, and remaining balance. */
export function EnvelopeRow({ envelope, variant = 'row' }: EnvelopeRowProps) {
  if (variant === 'card') {
    return <EnvelopeCardView envelope={envelope} />;
  }

  const isOverspent = envelope.balance < 0;

  return (
    <>
      <div className="px-4 py-3 md:hidden">
        <EnvelopeRowView envelope={envelope} />
      </div>

      <div className="hidden grid-cols-[minmax(0,1fr)_6rem_6rem_6rem] items-center gap-3 px-4 py-3 md:grid">
        <p className="truncate text-sm font-medium text-foreground">
          {envelope.name}
        </p>
        <p className="text-right text-sm tabular-nums text-foreground">
          {formatMoney(envelope.budgeted)}
        </p>
        <p className="text-right text-sm tabular-nums text-muted">
          {formatMoney(envelope.spent)}
        </p>
        <p
          className={`text-right text-sm tabular-nums ${isOverspent ? 'text-negative' : 'text-mint'}`}
        >
          {formatMoney(envelope.balance)}
        </p>
      </div>
    </>
  );
}
