'use client';

import { useEffect, useState, type ReactNode } from 'react';

import type { BudgetData } from '@/lib/types';
import {
  currentMonth,
  formatMonthLabel,
  isAfterCurrentMonth,
  shiftMonth,
} from '@/lib/month';

import { AppShell, pageHeaderClassName, pageMainClassName, pageTitleClassName } from '@/components/AppShell';
import { BudgetSummaryCards } from './BudgetSummary';
import { EnvelopeRow, EnvelopeTableHeader } from './EnvelopeRow';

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

type MonthNavButtonProps = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
};

/** Accessible icon button for month navigation. */
function MonthNavButton({
  label,
  onClick,
  disabled = false,
  children,
}: MonthNavButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-card hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
    >
      {children}
    </button>
  );
}

/** Main budget page — fetches and displays envelopes for the selected month. */
export function BudgetPage() {
  const [month, setMonth] = useState(currentMonth);
  const [state, setState] = useState<BudgetState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;

    /** Fetches budget JSON for the selected month. */
    async function load() {
      setState({ status: 'loading' });

      try {
        const res = await fetch(
          `/api/budget?month=${encodeURIComponent(month)}`,
        );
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
  }, [month]);

  const canGoForward = !isAfterCurrentMonth(month);

  return (
    <AppShell>
      <header className={pageHeaderClassName}>
        <h1 className={pageTitleClassName}>Theoretical</h1>
        <div className="mt-3 flex items-center justify-between gap-2 md:mt-4">
          <MonthNavButton
            label="Previous month"
            onClick={() => setMonth(m => shiftMonth(m, -1))}
          >
            <ChevronLeftIcon />
          </MonthNavButton>

          <p className="min-w-0 flex-1 text-center text-sm font-medium text-foreground md:text-base">
            {formatMonthLabel(month)}
          </p>

          <MonthNavButton
            label="Next month"
            disabled={!canGoForward}
            onClick={() => setMonth(m => shiftMonth(m, 1))}
          >
            <ChevronRightIcon />
          </MonthNavButton>
        </div>
      </header>

      <main className={`${pageMainClassName} overflow-y-visible`}>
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
          <div className="md:grid md:grid-cols-[minmax(220px,280px)_minmax(0,1fr)] md:items-start md:gap-8">
            <aside className="md:sticky md:top-0">
              <BudgetSummaryCards summary={state.data.summary} variant="hero" />
            </aside>

            <div className="mt-4 md:hidden">
              <h2 className="text-lg font-semibold text-foreground">
                Envelopes
              </h2>
              <div className="mt-3 flex flex-col gap-3">
                {groupEnvelopes(state.data).map(group => (
                  <section key={group.name} className="flex flex-col gap-3">
                    <h3 className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">
                      {group.name}
                    </h3>
                    {group.envelopes.map(envelope => (
                      <EnvelopeRow
                        key={envelope.id}
                        envelope={envelope}
                        variant="card"
                      />
                    ))}
                  </section>
                ))}

                {state.data.envelopes.length === 0 && (
                  <p className="py-8 text-center text-sm text-muted">
                    No expense categories found.
                  </p>
                )}
              </div>
            </div>

            <div className="hidden flex-col gap-3 md:grid">
              {groupEnvelopes(state.data).map(group => (
                <section
                  key={group.name}
                  className="overflow-hidden rounded-xl bg-card"
                >
                  <h2 className="border-b border-border px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted md:text-sm">
                    {group.name}
                  </h2>
                  <EnvelopeTableHeader />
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
          </div>
        )}
      </main>
    </AppShell>
  );
}

function ChevronLeftIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12.5 15L7.5 10L12.5 5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7.5 5L12.5 10L7.5 15"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
