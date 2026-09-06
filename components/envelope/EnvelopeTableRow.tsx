'use client';

import { Money } from '@/components/privacy/Money';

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
        <p className="flex justify-end text-sm tabular-nums text-foreground">
          <Money value={envelope.budgeted} field="budgeted" className="text-sm tabular-nums" />
        </p>
        <p className="flex justify-end text-sm tabular-nums text-muted">
          <Money value={envelope.spent} field="spent" className="text-sm tabular-nums" />
        </p>
        <p
          className={`flex justify-end text-sm tabular-nums ${isOverspent ? 'text-negative' : 'text-mint'}`}
        >
          <Money value={envelope.balance} field="balance" className="text-sm tabular-nums" />
        </p>
      </div>
    </>
  );
}
