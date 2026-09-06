'use client';

import { useEffect, useId } from 'react';

import type { PrivacyField } from '@/lib/privacy';

import { usePrivacy } from './PrivacyProvider';

type PrivacyModalProps = {
  onClose: () => void;
};

type ToggleRow = {
  field: PrivacyField | 'all';
  label: string;
  description: string;
};

const ROWS: ToggleRow[] = [
  {
    field: 'balance',
    label: 'Hide balances',
    description: 'Envelope balances, account balances, net worth',
  },
  {
    field: 'spent',
    label: 'Hide spent',
    description: 'Spent amounts on envelopes and summaries',
  },
  {
    field: 'budgeted',
    label: 'Hide budgeted',
    description: 'Budgeted amounts on envelopes and summaries',
  },
  {
    field: 'all',
    label: 'Hide all',
    description: 'Redact every money value in the app',
  },
];

/**
 * Privacy settings modal: bottom sheet on mobile, centered dialog on
 * desktop. Toggles apply immediately and persist; no Save button.
 */
export function PrivacyModal({ onClose }: PrivacyModalProps) {
  const titleId = useId();
  const { settings, allHidden, setField, setAll } = usePrivacy();

  useEffect(() => {
    /** Closes the modal on Escape. */
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  /** Resolves the checked state for a row (individual or master). */
  function isChecked(row: ToggleRow): boolean {
    return row.field === 'all' ? allHidden : settings[row.field];
  }

  /** Applies a row toggle; the master row sets all three fields. */
  function toggleRow(row: ToggleRow) {
    if (row.field === 'all') {
      setAll(!allHidden);
    } else {
      setField(row.field, !settings[row.field]);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 p-0 sm:items-center sm:p-4"
      role="presentation"
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex w-full max-w-[430px] flex-col overflow-hidden rounded-t-2xl bg-background shadow-xl sm:rounded-2xl"
      >
        <header className="border-b border-border px-4 py-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id={titleId} className="text-base font-semibold text-foreground">
              Privacy
            </h2>
            <button
              type="button"
              aria-label="Close privacy settings"
              onClick={onClose}
              className="flex size-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-card hover:text-foreground"
            >
              <CloseIcon />
            </button>
          </div>
          <p className="mt-1 text-xs text-muted">
            Hidden amounts show as a squiggle — tap one to reveal it.
          </p>
        </header>

        <div className="flex flex-col">
          {ROWS.map(row => (
            <label
              key={row.field}
              className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-card/60"
            >
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-medium text-foreground">
                  {row.label}
                </span>
                <span className="text-xs text-muted">{row.description}</span>
              </span>
              <input
                type="checkbox"
                className="size-4 shrink-0 accent-mint"
                checked={isChecked(row)}
                onChange={() => toggleRow(row)}
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

/** X glyph for the modal close button. */
function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M4 4L12 12M12 4L4 12"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
