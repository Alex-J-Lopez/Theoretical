'use client';

import { useEffect, useId, useRef, useState, type ChangeEvent, type DragEvent } from 'react';

import { formatMoney } from '@/lib/money';
import type { AccountItem, AccountType, AccountsSummary } from '@/lib/types';

import {
  AppShell,
  pageHeaderClassName,
  pageMainClassName,
  pageTitleClassName,
} from '@/components/AppShell';
import { CsvImportModal } from '@/components/accounts/CsvImportModal';

const ACCEPTED_EXTENSIONS = ['.csv'] as const;
const ACCEPT_ATTR = ACCEPTED_EXTENSIONS.join(',');

type AccountsState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; accounts: AccountItem[] };

type ImportSession = {
  fileName: string;
  csvText: string;
};

/** Returns true when the file name looks like a supported import format. */
function isSupportedImportFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return ACCEPTED_EXTENSIONS.some(ext => lower.endsWith(ext));
}

/** Human-readable label for an Actual account type. */
function formatAccountType(type: AccountType): string {
  return type.charAt(0).toUpperCase() + type.slice(1);
}

/** Accounts tab — pick a target account and import a CSV. */
export function AccountsPage() {
  const [state, setState] = useState<AccountsState>({ status: 'loading' });
  const [accountId, setAccountId] = useState('');
  const [importSession, setImportSession] = useState<ImportSession | null>(
    null,
  );
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const selectId = useId();

  useEffect(() => {
    let cancelled = false;

    /** Loads open accounts for the target-account picker. */
    async function load() {
      setState({ status: 'loading' });

      try {
        const res = await fetch('/api/accounts');
        const json = await res.json();

        if (!res.ok) {
          throw new Error(json.error ?? 'Failed to load accounts');
        }

        if (cancelled) return;

        const summary = json as AccountsSummary;
        setState({ status: 'ready', accounts: summary.accounts });
        setAccountId(prev => {
          if (prev && summary.accounts.some(a => a.id === prev)) return prev;
          return summary.accounts[0]?.id ?? '';
        });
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

  const selectedAccount =
    state.status === 'ready'
      ? (state.accounts.find(a => a.id === accountId) ?? null)
      : null;

  /** Reads a CSV file and opens the import modal. */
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

  function reloadAccounts() {
    void (async () => {
      try {
        const res = await fetch('/api/accounts');
        const json = await res.json();
        if (!res.ok) return;
        const summary = json as AccountsSummary;
        setState({ status: 'ready', accounts: summary.accounts });
      } catch {
        // Keep existing state if refresh fails.
      }
    })();
  }

  return (
    <AppShell>
      <header className={pageHeaderClassName}>
        <h1 className={pageTitleClassName}>Accounts</h1>
        <p className="mt-1 text-sm text-muted">
          Import CSV transactions into an Actual account.
        </p>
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

        {state.status === 'ready' && state.accounts.length === 0 && (
          <p className="py-8 text-center text-sm text-muted">
            No open accounts found in this budget.
          </p>
        )}

        {state.status === 'ready' && state.accounts.length > 0 && (
          <div className="flex flex-col gap-5">
            <section className="flex flex-col gap-2">
              <label
                htmlFor={selectId}
                className="text-xs font-semibold uppercase tracking-wide text-muted"
              >
                Target source account
              </label>
              <div className="relative">
                <select
                  id={selectId}
                  value={accountId}
                  onChange={event => setAccountId(event.target.value)}
                  className="w-full appearance-none rounded-xl border border-border bg-card px-4 py-3 pr-10 text-sm text-foreground outline-none transition-colors focus:border-mint"
                >
                  {state.accounts.map(account => (
                    <option key={account.id} value={account.id}>
                      {account.name}
                      {account.offbudget ? ' (off budget)' : ''}
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted">
                  <ChevronDownIcon />
                </span>
              </div>
            </section>

            {selectedAccount && (
              <SelectedAccountDetail account={selectedAccount} />
            )}

            <section className="flex flex-col gap-3">
              <div
                role="button"
                tabIndex={0}
                aria-label="Select a CSV file to import"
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
                className={`flex cursor-pointer flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-10 text-center transition-colors ${
                  isDragging
                    ? 'border-mint bg-mint/10'
                    : 'border-border bg-card hover:border-mint/50'
                }`}
              >
                <UploadIcon />
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-medium text-foreground">
                    Drop a CSV here or click to browse
                  </p>
                  <p className="text-xs text-muted">Supported format: CSV</p>
                </div>
                <span className="rounded-xl bg-foreground px-4 py-2.5 text-sm font-medium text-background">
                  Select File
                </span>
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
            </section>
          </div>
        )}
      </main>

      {importSession && selectedAccount && (
        <CsvImportModal
          accountId={selectedAccount.id}
          accountName={selectedAccount.name}
          fileName={importSession.fileName}
          csvText={importSession.csvText}
          onClose={() => setImportSession(null)}
          onImported={reloadAccounts}
        />
      )}
    </AppShell>
  );
}

/** Detail card for the currently selected target account. */
function SelectedAccountDetail({ account }: { account: AccountItem }) {
  return (
    <section
      aria-label={`Details for ${account.name}`}
      className="rounded-xl bg-card px-4 py-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">
            {account.name}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {account.offbudget ? 'Off budget' : 'On budget'}
            {account.type ? ` · ${formatAccountType(account.type)}` : ''}
          </p>
        </div>
        <p
          className={`shrink-0 text-lg font-semibold tabular-nums ${
            account.balance < 0 ? 'text-negative' : 'text-foreground'
          }`}
        >
          {formatMoney(account.balance)}
        </p>
      </div>

      {account.balanceCurrent != null && (
        <p className="mt-3 border-t border-border pt-3 text-xs text-muted">
          Bank-reported balance:{' '}
          <span className="font-medium tabular-nums text-foreground">
            {formatMoney(account.balanceCurrent)}
          </span>
        </p>
      )}
    </section>
  );
}

function ChevronDownIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 6L8 10L12 6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg
      width="40"
      height="40"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="text-muted"
    >
      <path
        d="M20 26V12M20 12L14.5 17.5M20 12L25.5 17.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10 28.5C10 31.2614 12.2386 33.5 15 33.5H25C27.7614 33.5 30 31.2614 30 28.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}
