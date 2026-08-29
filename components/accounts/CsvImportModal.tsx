'use client';

import { useEffect, useId, useState } from 'react';

import {
  CSV_DATE_FORMATS,
  formatCsvImportResultMessage,
  hasUsableCsvMappings,
} from '@/lib/csv-import';
import { formatMoney } from '@/lib/money';
import type {
  CsvFieldMapping,
  CsvImportApplyResult,
  CsvImportPrefs,
  CsvImportPreviewResult,
} from '@/lib/types';

type CsvImportModalProps = {
  accountId: string;
  accountName: string;
  fileName: string;
  csvText: string;
  onClose: () => void;
  onImported: () => void;
};

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | {
      status: 'ready';
      prefs: CsvImportPrefs;
      preview: CsvImportPreviewResult | null;
    };

const FIELD_OPTIONS: Array<{ key: keyof CsvFieldMapping; label: string }> = [
  { key: 'date', label: 'Date' },
  { key: 'amount', label: 'Amount' },
  { key: 'payee', label: 'Payee' },
  { key: 'notes', label: 'Notes' },
  { key: 'outflow', label: 'Outflow' },
  { key: 'inflow', label: 'Inflow' },
  { key: 'inOut', label: 'In/Out' },
];

/** Modal for mapping CSV columns, previewing, and applying an import. */
export function CsvImportModal({
  accountId,
  accountName,
  fileName,
  csvText,
  onClose,
  onImported,
}: CsvImportModalProps) {
  const titleId = useId();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [prefs, setPrefs] = useState<CsvImportPrefs | null>(null);
  const [preview, setPreview] = useState<CsvImportPreviewResult | null>(null);
  const [busy, setBusy] = useState<'preview' | 'import' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [applyResult, setApplyResult] = useState<CsvImportApplyResult | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;

    /** Loads saved Actual CSV prefs then runs an initial dry-run preview. */
    async function load() {
      setState({ status: 'loading' });
      setMessage(null);
      try {
        const prefsRes = await fetch(
          `/api/accounts/import/prefs?accountId=${encodeURIComponent(accountId)}`,
        );
        const prefsJson = await prefsRes.json();
        if (!prefsRes.ok) {
          throw new Error(prefsJson.error ?? 'Failed to load import prefs');
        }

        const initialPrefs = prefsJson as CsvImportPrefs;
        if (cancelled) return;

        setPrefs(initialPrefs);
        const previewResult = await runPreview(accountId, csvText, initialPrefs);
        if (cancelled) return;

        setPreview(previewResult.preview);
        setPrefs(previewResult.prefs);
        setState({
          status: 'ready',
          prefs: previewResult.prefs,
          preview: previewResult.preview,
        });
        if (!hasUsableCsvMappings(previewResult.prefs.mappings)) {
          setMessage(
            'Map Date and Amount, or Date plus Inflow/Outflow, then refresh preview.',
          );
        }
      } catch (err) {
        if (!cancelled) {
          setState({
            status: 'error',
            message:
              err instanceof Error ? err.message : 'Failed to open import',
          });
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [accountId, csvText]);

  async function handleRefreshPreview() {
    if (!prefs) return;
    setBusy('preview');
    setMessage(null);
    try {
      const result = await runPreview(accountId, csvText, prefs);
      setPrefs(result.prefs);
      setPreview(result.preview);
      if (!hasUsableCsvMappings(result.prefs.mappings)) {
        setMessage(
          'Map Date and Amount, or Date plus Inflow/Outflow, then refresh preview.',
        );
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Preview failed');
    } finally {
      setBusy(null);
    }
  }

  async function handleImport() {
    if (!prefs || !preview || !hasUsableCsvMappings(prefs.mappings)) return;
    setBusy('import');
    setMessage(null);
    try {
      const res = await fetch('/api/accounts/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId,
          csvText,
          prefs,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? json.errors?.[0]?.message ?? 'Import failed');
      }
      const result = json as CsvImportApplyResult;
      setApplyResult(result);
      setMessage(formatCsvImportResultMessage(result));
      onImported();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setBusy(null);
    }
  }

  function updatePrefs(patch: Partial<CsvImportPrefs>) {
    setPrefs(prev => (prev ? { ...prev, ...patch } : prev));
    if ('delimiter' in patch || 'hasHeaderRow' in patch) {
      setPreview(null);
    }
  }

  function updateMapping(key: keyof CsvFieldMapping, value: string) {
    setPrefs(prev => {
      if (!prev) return prev;
      const mappings: CsvFieldMapping = {
        date: null,
        amount: null,
        payee: null,
        notes: null,
        inOut: null,
        category: null,
        outflow: null,
        inflow: null,
        ...(prev.mappings ?? {}),
        [key]: value || null,
      };
      return { ...prev, mappings };
    });
  }

  const columns = preview?.columns ?? [];
  const mappings = prefs?.mappings;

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
        className="flex max-h-[92dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-2xl bg-background shadow-xl sm:rounded-2xl md:max-w-2xl"
      >
        <header className="border-b border-border px-4 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id={titleId} className="text-lg font-semibold text-foreground">
                Import CSV
              </h2>
              <p className="mt-0.5 truncate text-sm text-muted">
                {accountName} · {fileName}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-2 py-1 text-sm text-muted hover:bg-card hover:text-foreground"
            >
              Close
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          {state.status === 'loading' && (
            <p className="py-8 text-center text-sm text-muted">
              Preparing import…
            </p>
          )}

          {state.status === 'error' && (
            <div className="rounded-xl border border-negative/30 bg-negative/10 px-4 py-4">
              <p className="text-sm font-medium text-negative">{state.message}</p>
            </div>
          )}

          {state.status === 'ready' && prefs && (
            <div className="flex flex-col gap-5">
              <section className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold uppercase tracking-wide text-muted">
                    Delimiter
                  </span>
                  <select
                    value={prefs.delimiter}
                    onChange={e => updatePrefs({ delimiter: e.target.value })}
                    className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
                  >
                    <option value=",">Comma</option>
                    <option value=";">Semicolon</option>
                    <option value={'\t'}>Tab</option>
                    <option value="|">Pipe</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold uppercase tracking-wide text-muted">
                    Date format
                  </span>
                  <select
                    value={prefs.parseDateFormat ?? ''}
                    onChange={e =>
                      updatePrefs({
                        parseDateFormat: e.target.value || null,
                      })
                    }
                    className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
                  >
                    <option value="">Auto</option>
                    {CSV_DATE_FORMATS.map(f => (
                      <option key={f.format} value={f.format}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </label>
              </section>

              <section className="flex flex-col gap-2">
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={prefs.hasHeaderRow}
                    onChange={e =>
                      updatePrefs({ hasHeaderRow: e.target.checked })
                    }
                  />
                  First row is header
                </label>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={prefs.flipAmount}
                    onChange={e =>
                      updatePrefs({ flipAmount: e.target.checked })
                    }
                  />
                  Flip amount signs
                </label>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={prefs.inOutMode}
                    onChange={e => updatePrefs({ inOutMode: e.target.checked })}
                  />
                  Use In/Out column
                </label>
                {prefs.inOutMode && (
                  <label className="flex flex-col gap-1 text-xs">
                    <span className="font-semibold uppercase tracking-wide text-muted">
                      Out value
                    </span>
                    <input
                      type="text"
                      value={prefs.outValue}
                      onChange={e => updatePrefs({ outValue: e.target.value })}
                      placeholder="Value that means outflow"
                      className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
                    />
                    <span className="text-muted">
                      Cell value in the In/Out column that means outflow (for
                      example debit or out).
                    </span>
                  </label>
                )}
              </section>

              <section className="flex flex-col gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Column mapping
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {FIELD_OPTIONS.map(field => (
                    <label key={field.key} className="flex flex-col gap-1 text-xs">
                      <span className="text-muted">{field.label}</span>
                      <select
                        value={mappings?.[field.key] ?? ''}
                        onChange={e => updateMapping(field.key, e.target.value)}
                        className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
                      >
                        <option value="">—</option>
                        {columns.map(col => (
                          <option key={col} value={col}>
                            {col}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </section>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleRefreshPreview}
                  disabled={busy !== null}
                  className="flex-1 rounded-xl border border-border bg-card px-3 py-2.5 text-sm font-medium text-foreground disabled:opacity-50"
                >
                  {busy === 'preview' ? 'Previewing…' : 'Refresh preview'}
                </button>
              </div>

              {preview && (
                <section className="flex flex-col gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Preview ({preview.importableCount} importable
                    {preview.errorCount > 0
                      ? `, ${preview.errorCount} with errors`
                      : ''}
                    )
                  </p>
                  <p className="text-xs text-muted">
                    Dry run: {preview.dryRun.added.length} would add,{' '}
                    {preview.dryRun.updated.length} would update
                  </p>
                  <div className="overflow-hidden rounded-xl border border-border bg-card">
                    <div className="max-h-56 overflow-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 bg-card text-muted">
                          <tr>
                            <th className="px-3 py-2 font-medium">Date</th>
                            <th className="px-3 py-2 font-medium">Payee</th>
                            <th className="px-3 py-2 font-medium">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {preview.rows.slice(0, 25).map((row, index) => (
                            <tr
                              key={`${row.date}-${index}`}
                              className={row.error ? 'bg-negative/5' : undefined}
                            >
                              <td className="px-3 py-2 tabular-nums text-foreground">
                                {row.date ?? '—'}
                              </td>
                              <td className="max-w-[8rem] truncate px-3 py-2 text-foreground">
                                {row.error ?? row.payeeName ?? '—'}
                              </td>
                              <td className="px-3 py-2 tabular-nums text-foreground">
                                {row.amountCents == null
                                  ? '—'
                                  : formatMoney(row.amountCents)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              )}

              {message && (
                <p
                  className={`rounded-xl px-4 py-3 text-sm ${
                    applyResult &&
                    applyResult.errors.length === 0 &&
                    !applyResult.syncWarning
                      ? 'bg-mint/10 text-foreground'
                      : 'border border-negative/30 bg-negative/10 text-negative'
                  }`}
                  role="status"
                >
                  {message}
                </p>
              )}
            </div>
          )}
        </div>

        <footer className="flex gap-2 border-t border-border px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-border bg-card px-3 py-2.5 text-sm font-medium text-foreground"
          >
            {applyResult ? 'Done' : 'Cancel'}
          </button>
          {!applyResult && (
            <button
              type="button"
              onClick={handleImport}
              disabled={
                busy !== null ||
                state.status !== 'ready' ||
                !preview ||
                preview.importableCount === 0 ||
                !hasUsableCsvMappings(prefs?.mappings)
              }
              className="flex-1 rounded-xl bg-foreground px-3 py-2.5 text-sm font-medium text-background disabled:opacity-40"
            >
              {busy === 'import' ? 'Importing…' : 'Import'}
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}

async function runPreview(
  accountId: string,
  csvText: string,
  prefs: CsvImportPrefs,
): Promise<{ prefs: CsvImportPrefs; preview: CsvImportPreviewResult }> {
  const res = await fetch('/api/accounts/import/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accountId, csvText, prefs }),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error ?? 'Preview failed');
  }
  return {
    prefs: (json.prefs as CsvImportPrefs) ?? prefs,
    preview: json as CsvImportPreviewResult,
  };
}
