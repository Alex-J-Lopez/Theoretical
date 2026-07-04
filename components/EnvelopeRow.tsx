'use client';

import { formatMoney } from '@/lib/money';
import type { Envelope } from '@/lib/types';

type EnvelopeRowProps = {
  envelope: Envelope;
};

/** Single envelope row showing budgeted, spent, and remaining balance. */
export function EnvelopeRow({ envelope }: EnvelopeRowProps) {
  const isOverspent = envelope.balance < 0;

  return (
    <>
      <div className="flex items-center justify-between gap-3 px-4 py-3 md:hidden">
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
            {formatMoney(envelope.budgeted)}
          </p>
          <p
            className={`text-xs tabular-nums ${isOverspent ? 'text-negative' : 'text-mint'}`}
          >
            {formatMoney(envelope.balance)} left
          </p>
        </div>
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

/** Column headers for envelope tables on wide screens. */
export function EnvelopeTableHeader() {
  return (
    <div className="hidden grid-cols-[minmax(0,1fr)_6rem_6rem_6rem] gap-3 border-b border-border px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted md:grid">
      <span>Category</span>
      <span className="text-right">Budgeted</span>
      <span className="text-right">Spent</span>
      <span className="text-right">Left</span>
    </div>
  );
}
