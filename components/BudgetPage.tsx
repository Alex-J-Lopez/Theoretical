'use client';

import { useEffect, useState } from 'react';

import type { BudgetData } from '@/lib/types';
import { formatMonthLabel } from '@/lib/month';

import { AppNav } from '@/components/AppNav';
import { BudgetSummaryCards } from './BudgetSummary';
import { EnvelopeRow } from './EnvelopeRow';

type BudgetState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: BudgetData };

/** Groups flat envelope list by category group for section rendering. */
function groupEnvelopes(data: BudgetData) {
  const groups = new Map<string, { name: string; envelopes: BudgetData['envelopes'] }>();

  for (const envelope of data.envelopes) {
    const existing = groups.get(envelope.groupId);
    if (existing) {
      existing.envelopes.push(envelope);
    } else {
      groups.set(envelope.groupId, {
        name: envelope.groupName,
        envelopes: [envelope],
      });
    }
  }

  return Array.from(groups.values());
}

/** Main budget page — fetches and displays the current month's envelopes. */
export function BudgetPage() {
  const [state, setState] = useState<BudgetState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;

    /** Fetches budget JSON from the API on mount. */
    async function load() {
      try {
        const res = await fetch('/api/budget');
        const json = await res.json();

        if (!res.ok) {
          throw new Error(json.error ?? 'Failed to load budget');
        }

        if (!cancelled) {
          setState({ status: 'ready', data: json as BudgetData });
        }
      } catch (err) {
        if (!cancelled) {
          setState({
            status: 'error',
            message:
              err instanceof Error ? err.message : 'Failed to load budget',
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
    <div className="mx-auto flex min-h-full w-full max-w-[430px] flex-col bg-background">
      <header className="border-b border-border px-4 py-5">
        <h1 className="text-xl font-semibold text-foreground">Theoretical</h1>
        {state.status === 'ready' && (
          <p className="mt-1 text-sm text-muted">
            {formatMonthLabel(state.data.month)}
          </p>
        )}
      </header>

      <main className="flex flex-1 flex-col gap-4 px-4 py-4">
        {state.status === 'loading' && (
          <p className="py-8 text-center text-sm text-muted">
            Loading budget…
          </p>
        )}

        {state.status === 'error' && (
          <div className="rounded-xl border border-negative/30 bg-negative/10 px-4 py-4">
            <p className="text-sm font-medium text-negative">
              Could not load budget
            </p>
            <p className="mt-1 text-sm text-muted">{state.message}</p>
          </div>
        )}

        {state.status === 'ready' && (
          <>
            <BudgetSummaryCards summary={state.data.summary} />

            <div className="flex flex-col gap-3">
              {groupEnvelopes(state.data).map(group => (
                <section
                  key={group.name}
                  className="overflow-hidden rounded-xl bg-card"
                >
                  <h2 className="border-b border-border px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
                    {group.name}
                  </h2>
                  <div className="divide-y divide-border">
                    {group.envelopes.map(envelope => (
                      <EnvelopeRow key={envelope.id} envelope={envelope} />
                    ))}
                  </div>
                </section>
              ))}

              {state.data.envelopes.length === 0 && (
                <p className="py-8 text-center text-sm text-muted">
                  No expense categories found.
                </p>
              )}
            </div>
          </>
        )}
      </main>

      <AppNav />
    </div>
  );
}
