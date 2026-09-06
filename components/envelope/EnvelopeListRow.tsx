'use client';

import { Money } from '@/components/privacy/Money';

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
        <p className="flex items-center gap-1 text-xs text-muted">
          <Money value={envelope.spent} field="spent" className="text-xs tabular-nums" />
          spent
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="flex items-center justify-end gap-1 text-sm font-medium tabular-nums text-foreground">
          <Money value={envelope.budgeted} field="budgeted" className="text-sm tabular-nums" />
          budgeted
        </p>
        <p
          className={`flex items-center justify-end gap-1 text-xs tabular-nums ${isOverspent ? 'text-negative' : 'text-mint'}`}
        >
          <Money value={envelope.balance} field="balance" className="text-xs tabular-nums" />
          balance
        </p>
      </div>
    </div>
  );
}
