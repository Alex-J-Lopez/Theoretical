'use client';

import { formatMoney } from '@/lib/money';

import {
  type EnvelopeDisplayProps,
  isEnvelopeOverspent,
} from './envelope-display';
import { EnvelopeListRow } from './EnvelopeListRow';

/** Responsive envelope row: compact list on small screens, column grid on md+. */
export function EnvelopeTableRow({ envelope }: EnvelopeDisplayProps) {
  const isOverspent = isEnvelopeOverspent(envelope);

  return (
    <>
      <div className="px-4 py-3 md:hidden">
        <EnvelopeListRow envelope={envelope} />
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
