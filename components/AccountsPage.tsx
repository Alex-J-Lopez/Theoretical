'use client';

import { useEffect, useState } from 'react';

import type { AccountsSummary } from '@/lib/types';

import {
  AppShell,
  pageHeaderClassName,
  pageMainClassName,
  pageTitleClassName,
} from '@/components/AppShell';
import { AccountVaultView } from '@/components/accounts/AccountVaultView';

type AccountsState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; summary: AccountsSummary };

/** Accounts tab — Actual-style vault of open account balances. */
export function AccountsPage() {
  const [state, setState] = useState<AccountsState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;

    /** Loads open accounts and vault totals. */
    async function load() {
      setState({ status: 'loading' });

      try {
        const res = await fetch('/api/accounts');
        const json = await res.json();

        if (!res.ok) {
          throw new Error(json.error ?? 'Failed to load accounts');
        }

        if (cancelled) return;

        setState({ status: 'ready', summary: json as AccountsSummary });
      } catch (err) {
        if (!cancelled) {
          setState({
            status: 'error',
            message:
              err instanceof Error ? err.message : 'Failed to load accounts',
          });
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <AppShell>
      <header className={pageHeaderClassName}>
        <h1 className={pageTitleClassName}>Accounts</h1>
      </header>

      <main className={pageMainClassName}>
        {state.status === 'loading' && (
          <p className="py-8 text-center text-sm text-muted">
            Loading accounts…
          </p>
        )}

        {state.status === 'error' && (
          <div className="rounded-xl border border-negative/30 bg-negative/10 px-4 py-4">
            <p className="text-sm font-medium text-negative">
              Could not load accounts
            </p>
            <p className="mt-1 text-sm text-muted">{state.message}</p>
          </div>
        )}

        {state.status === 'ready' && state.summary.accounts.length === 0 && (
          <p className="py-8 text-center text-sm text-muted">
            No open accounts found in this budget.
          </p>
        )}

        {state.status === 'ready' && state.summary.accounts.length > 0 && (
          <AccountVaultView data={state.summary} />
        )}
      </main>
    </AppShell>
  );
}
