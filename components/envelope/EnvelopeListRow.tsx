'use client';

import { formatMoney } from '@/lib/money';

import {
  type EnvelopeDisplayProps,
  isEnvelopeOverspent,
} from './envelope-display';

/** Compact single-row envelope layout for chat and list contexts. */
export function EnvelopeListRow({ envelope }: EnvelopeDisplayProps) {
  const isOverspent = isEnvelopeOverspent(envelope);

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
