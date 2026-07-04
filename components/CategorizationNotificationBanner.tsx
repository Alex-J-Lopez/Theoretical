'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import type { CategorizationNotificationStatus } from '@/lib/types';

const POLL_INTERVAL_MS = 60_000;

/** Banner prompting the user to categorize newly synced transactions. */
export function CategorizationNotificationBanner() {
  const [notification, setNotification] =
    useState<CategorizationNotificationStatus | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function pollSync() {
      try {
        const response = await fetch('/api/sync');
        const json = (await response.json()) as {
          notification?: CategorizationNotificationStatus;
        };
        if (!cancelled && response.ok && json.notification) {
          setNotification(json.notification);
        }
      } catch {
        // Ignore transient network errors during background polling.
      }
    }

    const interval = window.setInterval(() => {
      void pollSync();
    }, POLL_INTERVAL_MS);

    void pollSync();

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  async function dismiss() {
    try {
      const response = await fetch('/api/categorization/notifications', {
        method: 'DELETE',
      });
      const json = (await response.json()) as CategorizationNotificationStatus;
      if (response.ok) {
        setNotification(json);
      }
    } catch {
      // Keep the banner visible if dismiss fails.
    }
  }

  if (!notification?.pending || notification.count === 0) {
    return null;
  }

  const label =
    notification.count === 1
      ? '1 transaction needs categorizing'
      : `${notification.count} transactions need categorizing`;

  return (
    <div className="border-b border-mint/30 bg-mint/10 px-4 py-3 md:px-8">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground">{label}</p>
          <p className="mt-0.5 text-xs text-muted">
            New uncategorized transactions were found during sync.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/advisor?categorize=1"
            className="rounded-lg bg-mint px-3 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
          >
            Review
          </Link>
          <button
            type="button"
            onClick={() => void dismiss()}
            className="rounded-lg px-2 py-1.5 text-xs font-medium text-muted transition-colors hover:text-foreground"
            aria-label="Dismiss categorization notification"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
