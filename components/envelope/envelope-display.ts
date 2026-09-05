import type { Envelope } from '@/lib/types';

export type EnvelopeDisplayProps = {
  envelope: Envelope;
};

/** Whether the envelope has a negative remaining balance. */
export function isEnvelopeOverspent(envelope: Envelope) {
  return envelope.balance < 0;
}

/** Spent-to-balance ratio for progress bars; NaN when balance is zero. */
export function envelopeSpentRatio(envelope: Envelope) {
  return (-1 * envelope.spent) / envelope.balance;
}
