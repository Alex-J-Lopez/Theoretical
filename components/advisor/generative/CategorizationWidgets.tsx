'use client';

import { useCallback, useState } from 'react';

import type {
  CategorizationApplyResult,
  CategorizationBatch,
  TransactionCategorizationProposal,
  UncategorizedTransactions,
} from '@/lib/types';

import { Money } from '@/components/privacy/Money';

type RowStatus =
  | 'pending'
  | 'applying'
  | 'confirmed'
  | 'reguessing'
  | 'error';

type RowErrorKind = 'apply' | 'reguess';

type RowState = {
  status: RowStatus;
  error?: string;
  errorKind?: RowErrorKind;
  excludeCategories: string[];
};

export type CategorizationReviewCallbacks = {
  onSendMessage: (text: string) => void;
};

const confidenceStyles = {
  high: 'bg-mint/15 text-mint',
  medium: 'bg-amber-500/15 text-amber-700',
  low: 'bg-muted/20 text-muted',
  none: 'bg-border/50 text-muted',
};

/**
 * Applies approved categorizations via POST /api/transactions/categorize.
 */
async function applyItems(
  items: Array<{ transactionId: string; categoryId: string }>,
) {
  const response = await fetch('/api/transactions/categorize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  });

  const payload = (await response.json()) as {
    applied?: number;
    failed?: Array<{ transactionId: string; error: string }>;
    error?: string;
  };

  if (!response.ok) {
    throw new Error(payload.error ?? 'Failed to apply categorizations');
  }

  return payload;
}

/**
 * Calls POST /api/transactions/suggest-category to re-run LLM review with exclusions.
 */
async function suggestCategoryAgain(
  proposal: TransactionCategorizationProposal,
  excludeCategories: string[],
): Promise<TransactionCategorizationProposal> {
  const response = await fetch('/api/transactions/suggest-category', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transactionId: proposal.transactionId,
      accountId: proposal.accountId,
      accountName: proposal.accountName,
      payee: proposal.payee,
      amount: proposal.amount,
      date: proposal.date,
      excludeCategories,
    }),
  });

  const payload = (await response.json()) as
    | TransactionCategorizationProposal
    | { error?: string };

  if (!response.ok || !('transactionId' in payload)) {
    throw new Error(
      ('error' in payload && payload.error) || 'Failed to re-suggest category',
    );
  }

  return payload;
}

/**
 * Renders one categorization proposal with confidence/source badges and actions.
 */
function CategorizationRow({
  proposal,
  rowState,
  onConfirm,
  onReject,
  onRetryReguess,
}: {
  proposal: TransactionCategorizationProposal;
  rowState: RowState;
  onConfirm: () => void;
  onReject: () => void;
  onRetryReguess: () => void;
}) {
  const actionsVisible =
    rowState.status === 'pending' || rowState.status === 'error';
  const isApplyError =
    rowState.status === 'error' && rowState.errorKind === 'apply';
  const isReguessError =
    rowState.status === 'error' && rowState.errorKind === 'reguess';
  const canConfirm =
    actionsVisible &&
    Boolean(proposal.suggestedCategoryId) &&
    !proposal.needsUserInput;
  const canReject = actionsVisible && !isReguessError;
  const canRetryReguess = isReguessError;

  return (
    <div className="rounded-xl border border-border bg-background px-3 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">
            {proposal.payee}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {proposal.date} · {proposal.accountName}
          </p>
        </div>
        <p className="shrink-0 text-sm font-medium tabular-nums text-negative">
          <Money value={proposal.amount} field="balance" className="text-sm font-medium tabular-nums" />
        </p>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${confidenceStyles[proposal.confidence]}`}
        >
          {proposal.confidence}
        </span>
        <span className="rounded-full bg-border/40 px-2.5 py-0.5 text-xs font-medium text-muted">
          {proposal.source === 'llm' ? 'AI' : 'history'}
        </span>
        {proposal.suggestedCategoryName ? (
          <span className="rounded-lg bg-mint/10 px-2.5 py-0.5 text-xs font-medium text-mint">
            {proposal.suggestedCategoryName}
          </span>
        ) : (
          <span className="text-xs text-muted">No suggestion</span>
        )}
        {proposal.historyWas && proposal.source === 'llm' && (
          <span className="text-xs text-muted">was {proposal.historyWas}</span>
        )}
        {proposal.needsUserInput && (
          <span className="text-xs text-amber-700">Needs your input</span>
        )}
      </div>

      <p className="mt-1.5 text-xs text-muted">{proposal.rationale}</p>

      {rowState.status === 'confirmed' && (
        <p className="mt-2 text-xs font-medium text-mint">Confirmed</p>
      )}
      {rowState.status === 'reguessing' && (
        <p className="mt-2 text-xs text-muted">Asking AI for another category…</p>
      )}
      {rowState.status === 'applying' && (
        <p className="mt-2 text-xs text-muted">Applying…</p>
      )}
      {rowState.status === 'error' && (
        <p className="mt-2 text-xs text-negative">
          {rowState.error ?? 'Could not apply'}
        </p>
      )}

      {canConfirm || canReject || canRetryReguess ? (
        <div className="mt-3 flex gap-2">
          {canConfirm ? (
            <button
              type="button"
              onClick={onConfirm}
              className="flex-1 rounded-lg bg-mint px-3 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90"
            >
              {isApplyError ? 'Try again' : 'Confirm'}
            </button>
          ) : null}
          {canRetryReguess ? (
            <button
              type="button"
              onClick={onRetryReguess}
              className="flex-1 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-border/30"
            >
              Try again
            </button>
          ) : null}
          {canReject ? (
            <button
              type="button"
              onClick={onReject}
              className="flex-1 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-border/30"
            >
              Reject
            </button>
          ) : null}
        </div>
      ) : null}

      {rowState.status === 'pending' && proposal.needsUserInput && (
        <p className="mt-2 text-xs text-muted">
          Ask the advisor which category fits, or provide context in chat.
        </p>
      )}
    </div>
  );
}

/**
 * Interactive review card for LLM-reviewed categorization proposals.
 * Confirm applies via API; Reject re-asks the LLM in place with exclusions.
 * Does not message the advisor — the user can chat when ready.
 */
export function CategorizationReviewCard({ data }: { data: CategorizationBatch }) {
  const [proposals, setProposals] = useState(data.proposals);
  const [rowStates, setRowStates] = useState<Record<string, RowState>>(() =>
    Object.fromEntries(
      data.proposals.map(proposal => [
        proposal.transactionId,
        { status: 'pending' as const, excludeCategories: [] },
      ]),
    ),
  );
  const [batchApplying, setBatchApplying] = useState(false);

  /** Patches per-row apply/reguess status without resetting other rows. */
  const updateRow = useCallback(
    (transactionId: string, patch: Partial<RowState>) => {
      setRowStates(prev => ({
        ...prev,
        [transactionId]: { ...prev[transactionId], ...patch },
      }));
    },
    [],
  );

  /** Writes one approved categorization without messaging the advisor. */
  const confirmProposal = useCallback(
    async (proposal: TransactionCategorizationProposal) => {
      if (!proposal.suggestedCategoryId) {
        return;
      }

      updateRow(proposal.transactionId, { status: 'applying' });

      try {
        await applyItems([
          {
            transactionId: proposal.transactionId,
            categoryId: proposal.suggestedCategoryId,
          },
        ]);
        updateRow(proposal.transactionId, { status: 'confirmed' });
      } catch (err) {
        updateRow(proposal.transactionId, {
          status: 'error',
          errorKind: 'apply',
          error: err instanceof Error ? err.message : 'Apply failed',
        });
      }
    },
    [updateRow],
  );

  /**
   * Re-runs LLM review with the given exclusions, updating the row in place.
   */
  const requestReguess = useCallback(
    async (
      proposal: TransactionCategorizationProposal,
      excludeCategories: string[],
    ) => {
      updateRow(proposal.transactionId, {
        status: 'reguessing',
        excludeCategories,
      });

      try {
        const next = await suggestCategoryAgain(proposal, excludeCategories);
        setProposals(prev =>
          prev.map(item =>
            item.transactionId === proposal.transactionId ? next : item,
          ),
        );
        updateRow(proposal.transactionId, {
          status: 'pending',
          error: undefined,
          errorKind: undefined,
          excludeCategories,
        });
      } catch (err) {
        updateRow(proposal.transactionId, {
          status: 'error',
          errorKind: 'reguess',
          error: err instanceof Error ? err.message : 'Re-suggest failed',
          excludeCategories,
        });
      }
    },
    [updateRow],
  );

  /**
   * Rejects the current suggestion and re-runs LLM review with exclusions,
   * updating the row in place without messaging the advisor.
   */
  const rejectProposal = useCallback(
    async (proposal: TransactionCategorizationProposal) => {
      const prior = proposal.suggestedCategoryName;
      const existing =
        rowStates[proposal.transactionId]?.excludeCategories ?? [];
      const excludeCategories = prior
        ? [...new Set([...existing, prior])]
        : existing;
      await requestReguess(proposal, excludeCategories);
    },
    [requestReguess, rowStates],
  );

  /**
   * Retries a failed re-suggest using exclusions already stored on the row.
   * Does not add the current suggestion again.
   */
  const retryReguess = useCallback(
    async (proposal: TransactionCategorizationProposal) => {
      const excludeCategories =
        rowStates[proposal.transactionId]?.excludeCategories ?? [];
      await requestReguess(proposal, excludeCategories);
    },
    [requestReguess, rowStates],
  );

  /** Batch-applies pending history-sourced high-confidence proposals. */
  const confirmAllHighConfidence = useCallback(async () => {
    const eligible = proposals.filter(
      proposal =>
        proposal.source === 'history' &&
        proposal.confidence === 'high' &&
        proposal.suggestedCategoryId &&
        rowStates[proposal.transactionId]?.status === 'pending',
    );

    if (eligible.length === 0) {
      return;
    }

    setBatchApplying(true);
    for (const proposal of eligible) {
      updateRow(proposal.transactionId, { status: 'applying' });
    }

    try {
      const result = await applyItems(
        eligible.map(proposal => ({
          transactionId: proposal.transactionId,
          categoryId: proposal.suggestedCategoryId!,
        })),
      );

      const failedIds = new Set(
        (result.failed ?? []).map(item => item.transactionId),
      );
      const failedById = new Map(
        (result.failed ?? []).map(item => [item.transactionId, item.error]),
      );

      for (const proposal of eligible) {
        if (failedIds.has(proposal.transactionId)) {
          updateRow(proposal.transactionId, {
            status: 'error',
            errorKind: 'apply',
            error: failedById.get(proposal.transactionId),
          });
        } else {
          updateRow(proposal.transactionId, { status: 'confirmed' });
        }
      }
    } catch (err) {
      for (const proposal of eligible) {
        updateRow(proposal.transactionId, {
          status: 'error',
          errorKind: 'apply',
          error: err instanceof Error ? err.message : 'Batch apply failed',
        });
      }
    } finally {
      setBatchApplying(false);
    }
  }, [proposals, rowStates, updateRow]);

  if (proposals.length === 0) {
    return (
      <div className="rounded-xl border border-mint/30 bg-mint/10 px-4 py-4">
        <p className="text-sm font-medium text-mint">
          No uncategorized transactions
        </p>
        <p className="mt-1 text-xs text-muted">
          All expense transactions for this month are categorized.
        </p>
      </div>
    );
  }

  const pendingHigh = proposals.filter(
    proposal =>
      proposal.source === 'history' &&
      proposal.confidence === 'high' &&
      proposal.suggestedCategoryId &&
      rowStates[proposal.transactionId]?.status === 'pending',
  ).length;

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-border bg-card px-4 py-3">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">
          Review categorizations
        </p>
        <p className="mt-2 text-sm text-foreground">
          {proposals.length} of {data.summary.total} uncategorized
          transaction{data.summary.total === 1 ? '' : 's'} shown
        </p>
        <p className="mt-1 text-xs text-muted">
          {data.summary.highConfidence} high confidence ·{' '}
          {data.summary.needsInput} need your input
        </p>
      </div>

      {pendingHigh > 0 && (
        <button
          type="button"
          disabled={batchApplying}
          onClick={() => void confirmAllHighConfidence()}
          className="rounded-xl bg-mint px-4 py-3 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {batchApplying
            ? 'Applying…'
            : `Confirm all high confidence (${pendingHigh})`}
        </button>
      )}

      <div className="flex flex-col gap-2">
        {proposals.map(proposal => (
          <CategorizationRow
            key={proposal.transactionId}
            proposal={proposal}
            rowState={
              rowStates[proposal.transactionId] ?? {
                status: 'pending',
                excludeCategories: [],
              }
            }
            onConfirm={() => void confirmProposal(proposal)}
            onReject={() => void rejectProposal(proposal)}
            onRetryReguess={() => void retryReguess(proposal)}
          />
        ))}
      </div>
    </div>
  );
}

/** Read-only list of uncategorized transactions. */
export function UncategorizedTransactionsCard({
  data,
}: {
  data: UncategorizedTransactions;
}) {
  if (data.transactions.length === 0) {
    return (
      <div className="rounded-xl border border-mint/30 bg-mint/10 px-4 py-4">
        <p className="text-sm font-medium text-mint">
          No uncategorized transactions
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="rounded-xl bg-card px-4 py-3">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">
          Uncategorized
        </p>
        <p className="mt-1 text-sm text-foreground">
          {data.count} transaction{data.count === 1 ? '' : 's'} need
          categories
        </p>
      </div>
      {data.transactions.map(tx => (
        <div
          key={tx.id}
          className="flex items-center justify-between rounded-xl border border-border bg-background px-3 py-2.5"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">
              {tx.payee}
            </p>
            <p className="text-xs text-muted">
              {tx.date} · {tx.accountName}
            </p>
          </div>
          <p className="shrink-0 text-sm tabular-nums text-negative">
            <Money value={tx.amount} field="balance" className="text-sm tabular-nums" />
          </p>
        </div>
      ))}
    </div>
  );
}

/** Result card after categorizations are applied via the applyCategorizations tool. */
export function CategorizationApplyResultCard({
  data,
}: {
  data: CategorizationApplyResult;
}) {
  return (
    <div
      className={`rounded-xl border px-4 py-4 ${
        data.failed.length === 0
          ? 'border-mint/30 bg-mint/10'
          : 'border-amber-500/30 bg-amber-500/10'
      }`}
    >
      <p className="text-sm font-medium text-foreground">
        Applied {data.applied} categorization{data.applied === 1 ? '' : 's'}
      </p>
      {data.failed.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1">
          {data.failed.map(item => (
            <li key={item.transactionId} className="text-xs text-negative">
              {item.transactionId}: {item.error}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
