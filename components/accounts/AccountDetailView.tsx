'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';

import type { AccountDetail } from '@/lib/types';

import { Money } from '@/components/privacy/Money';

import {
  AppShell,
  pageHeaderClassName,
  pageMainClassName,
  pageTitleClassName,
} from '@/components/AppShell';
import {
  accountBalanceClassName,
  formatAccountType,
} from '@/components/accounts/account-display';
import { CsvImportModal } from '@/components/accounts/CsvImportModal';
import { TransactionFeed } from '@/components/accounts/TransactionFeed';

const ACCEPTED_EXTENSIONS = ['.csv'] as const;
const ACCEPT_ATTR = ACCEPTED_EXTENSIONS.join(',');

type DetailState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; detail: AccountDetail };

type ImportSession = {
  fileName: string;
  csvText: string;
};

/** Returns true when the file name looks like a supported import format. */
function isSupportedImportFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return ACCEPTED_EXTENSIONS.some(ext => lower.endsWith(ext));
}

/** Account detail — balance, CSV import, and full transaction history. */
export function AccountDetailView({ accountId }: { accountId: string }) {
  const [state, setState] = useState<DetailState>({ status: 'loading' });
  const [importSession, setImportSession] = useState<ImportSession | null>(
    null,
  );
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async (signal?: { cancelled: boolean }) => {
    setState({ status: 'loading' });

    try {
      const res = await fetch(
        `/api/accounts/${encodeURIComponent(accountId)}`,
      );
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error ?? 'Failed to load account');
      }

      if (signal?.cancelled) return;
      setState({ status: 'ready', detail: json as AccountDetail });
    } catch (err) {
      if (signal?.cancelled) return;
      setState({
        status: 'error',
        message:
          err instanceof Error ? err.message : 'Failed to load account',
      });
    }
  }, [accountId]);

  useEffect(() => {
    const signal = { cancelled: false };
    void load(signal);
    return () => {
      signal.cancelled = true;
    };
  }, [load]);

  const account =
    state.status === 'ready' ? state.detail.account : null;

  /** Reads a CSV file and opens the import modal for this account. */
  async function stageFile(file: File | undefined) {
    if (!file) return;

    if (!isSupportedImportFile(file)) {
      setFileError('Unsupported format. Use a CSV file.');
      return;
    }

    try {
      const csvText = await file.text();
      setFileError(null);
      setImportSession({ fileName: file.name, csvText });
    } catch {
      setFileError('Could not read that file.');
    }
  }

  function onFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    void stageFile(file);
    event.target.value = '';
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    void stageFile(event.dataTransfer.files?.[0]);
  }

  const title = account?.name ?? 'Account';

  return (
    <AppShell>
      <header className={pageHeaderClassName}>
        <div className="flex items-center gap-3">
          <Link
            href="/accounts"
            aria-label="Back to accounts"
            className="shrink-0 rounded-lg p-1 text-muted transition-colors hover:bg-card hover:text-foreground"
          >
            <ChevronLeftIcon />
          </Link>
          <h1 className={`${pageTitleClassName} min-w-0 truncate`}>{title}</h1>
        </div>
      </header>

      <main className={pageMainClassName}>
        {state.status === 'loading' && (
          <p className="py-8 text-center text-sm text-muted">
            Loading account…
          </p>
        )}

        {state.status === 'error' && (
          <div className="rounded-xl border border-negative/30 bg-negative/10 px-4 py-4">
            <p className="text-sm font-medium text-negative">
              Could not load account
            </p>
            <p className="mt-1 text-sm text-muted">{state.message}</p>
          </div>
        )}

        {state.status === 'ready' && account && (
          <div className="flex flex-col gap-4">
            <section
              aria-label={`Details for ${account.name}`}
              className="rounded-xl bg-card px-4 py-4"
            >
              <p className="text-xs text-muted">
                {account.offbudget ? 'Off budget' : 'On budget'}
                {account.type ? ` · ${formatAccountType(account.type)}` : ''}
              </p>
              <Money
                value={account.balance}
                field="balance"
                className={`mt-1 text-2xl font-semibold tabular-nums ${accountBalanceClassName(account.balance)}`}
              />
              {account.balanceCurrent != null && (
                <p className="mt-3 flex items-center gap-1 border-t border-border pt-3 text-xs text-muted">
                  Bank-reported balance:{' '}
                  <Money
                    value={account.balanceCurrent}
                    field="balance"
                    className="font-medium tabular-nums text-foreground"
                  />
                </p>
              )}
            </section>

            <div
              role="button"
              tabIndex={0}
              aria-label="Import a CSV file into this account"
              onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              onDragEnter={event => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragOver={event => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={event => {
                event.preventDefault();
                setIsDragging(false);
              }}
              onDrop={onDrop}
              className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
                isDragging
                  ? 'border-mint bg-mint/10'
                  : 'border-border bg-card hover:border-mint/50'
              }`}
            >
              <p className="text-sm font-medium text-foreground">Import CSV</p>
              <p className="text-xs text-muted">
                Drop a file here or click to browse
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPT_ATTR}
                className="sr-only"
                onChange={onFileInputChange}
              />
            </div>

            {fileError && (
              <p
                className="rounded-xl border border-negative/30 bg-negative/10 px-4 py-3 text-sm text-negative"
                role="status"
              >
                {fileError}
              </p>
            )}

            <TransactionFeed
              transactions={state.detail.transactions}
              title="Transactions"
              showAccountName={false}
            />
          </div>
        )}
      </main>

      {importSession && account && (
        <CsvImportModal
          accountId={account.id}
          accountName={account.name}
          fileName={importSession.fileName}
          csvText={importSession.csvText}
          onClose={() => setImportSession(null)}
          onImported={() => {
            setImportSession(null);
            void load();
          }}
        />
      )}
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
        d="M12.5 5L7.5 10L12.5 15"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
