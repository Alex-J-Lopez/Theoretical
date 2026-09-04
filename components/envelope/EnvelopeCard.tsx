'use client';

import { formatMoney } from '@/lib/money';

import { EnvelopeIconChip } from '@/components/EnvelopeIconChip';
import { ProgressBar } from '@/components/ProgressBar';

import {
  type EnvelopeDisplayProps,
  envelopeSpentRatio,
  isEnvelopeOverspent,
} from './envelope-display';

/** Card-style envelope layout for the budget tab: icon, bar, spent/balance. */
export function EnvelopeCard({ envelope }: EnvelopeDisplayProps) {
  const isOverspent = isEnvelopeOverspent(envelope);
  const usedRatio = envelopeSpentRatio(envelope);

  return (
    <div
      className={`rounded-2xl p-4 ${isOverspent ? 'bg-negative/5' : 'bg-card'}`}
    >
      <div className="flex items-center gap-3">
        <EnvelopeIconChip groupName={envelope.groupName} />
        <p className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
          {envelope.name}
        </p>
        <p className="shrink-0 font-mono text-sm font-medium tabular-nums">
          <span className="text-foreground">Balance:</span>{' '}
          <span className={isOverspent ? 'text-negative' : 'text-mint'}>
            {formatMoney(envelope.balance)}
          </span>
        </p>
      </div>

      {!Number.isNaN(usedRatio) && (
        <div className="mt-3">
          <ProgressBar
            value={usedRatio}
            fillClassName={
              envelope.balance === 0
                ? 'bg-blue-500'
                : isOverspent
                  ? 'bg-negative'
                  : 'bg-mint'
            }
            className="h-1"
          />
        </div>
      )}

      <div className="mt-2 flex items-center justify-between">
        <p className="text-xs text-muted">
          Spent: {formatMoney(envelope.spent)}
        </p>
        <p
          className={`text-xs tabular-nums text-foreground`}
        >
          Budgeted: {formatMoney(envelope.budgeted)}
        </p>
      </div>
    </div>
  );
}
