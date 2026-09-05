'use client';

import { useState } from 'react';

import { formatMoney } from '@/lib/money';
import type { PrivacyField } from '@/lib/privacy';

import { usePrivacy } from './PrivacyProvider';

type MoneyProps = {
  /** Actual integer amount in cents. */
  value: number;
  /** Which privacy field this amount belongs to. */
  field: PrivacyField;
  /** Extra classes for the revealed amount (color, size, font). */
  className?: string;
};

/**
 * Privacy-aware money display. Renders the formatted amount, or an
 * Actual-style squiggle when the field is redacted. The squiggle is a
 * tap-to-toggle button: tap to reveal, tap again to re-hide. Reveal state
 * is local, so it resets on page load.
 *
 * Until privacy settings finish loading from localStorage, the value is
 * treated as hidden (privacy-safe default — no flash of real amounts).
 */
export function Money({ value, field, className }: MoneyProps) {
  const { loaded, isHidden } = usePrivacy();
  const [revealed, setRevealed] = useState(false);

  const hidden = (loaded && isHidden(field)) || !loaded;

  if (!hidden) {
    return (
      <span className={className}>
        {formatMoney(value)}
      </span>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={revealed}
      aria-label={
        revealed
          ? 'Hidden amount revealed, tap to hide'
          : 'Hidden amount, tap to reveal'
      }
      onClick={() => setRevealed(r => !r)}
      className={`inline-flex cursor-pointer items-center rounded px-0.5 align-baseline transition-colors hover:bg-card focus-visible:outline focus-visible:outline-1 focus-visible:outline-mint ${className ?? ''}`}
    >
      {revealed ? (
        <span>{formatMoney(value)}</span>
      ) : (
        <Squiggle widthChars={formatMoney(value).length} />
      )}
    </button>
  );
}

type SquiggleProps = {
  /** Approximate character count of the hidden value, used for width. */
  widthChars: number;
};

/**
 * Wavy-line placeholder sized to roughly match the hidden value so layout
 * does not jump when amounts are redacted. Exported for use inside SVG
 * charts where a button cannot be rendered.
 */
export function Squiggle({ widthChars }: SquiggleProps) {
  // ~0.6em per character keeps the squiggle close to the real value width.
  const width = Math.max(24, Math.round(widthChars * 9));
  const height = 10;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      aria-hidden="true"
      className="text-muted"
    >
      <path
        d={`M1 ${height / 2} Q ${width * 0.125} 1, ${width * 0.25} ${height / 2} T ${width * 0.5} ${height / 2} T ${width * 0.75} ${height / 2} T ${width - 1} ${height / 2}`}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
