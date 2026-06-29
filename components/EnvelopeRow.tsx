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
          {formatMoney(envelope.budgeted)}
        </p>
        <p
          className={`text-xs tabular-nums ${isOverspent ? 'text-negative' : 'text-mint'}`}
        >
          {formatMoney(envelope.balance)} left
        </p>
      </div>
    </div>
  );
}
