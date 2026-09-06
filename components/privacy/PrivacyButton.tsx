'use client';

import { useState } from 'react';

import { usePrivacy } from './PrivacyProvider';
import { PrivacyModal } from './PrivacyModal';

/**
 * Eye icon button that opens the privacy modal. The icon reflects the
 * current state: open eye when nothing is hidden, eye-with-slash when any
 * redaction is active.
 */
export function PrivacyButton() {
  const { anyHidden } = usePrivacy();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label={
          anyHidden ? 'Privacy active, manage hidden amounts' : 'Manage hidden amounts'
        }
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="flex size-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-card hover:text-foreground"
      >
        {anyHidden ? <EyeOffIcon /> : <EyeIcon />}
      </button>

      {open && <PrivacyModal onClose={() => setOpen(false)} />}
    </>
  );
}

/** Open eye glyph — privacy off. */
function EyeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M2 10s2.8-5.5 8-5.5S18 10 18 10s-2.8 5.5-8 5.5S2 10 2 10Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/** Eye-with-slash glyph — privacy active. */
function EyeOffIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M2 10s2.8-5.5 8-5.5S18 10 18 10s-2.8 5.5-8 5.5S2 10 2 10Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M4 16L16 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
