'use client';

import { useMemo, useState } from 'react';

import { formatMoney } from '@/lib/money';
import { formatMonthLabel } from '@/lib/month';
import type {
  DebtPayoffChartPoint,
  DebtProfileProposal,
  DebtProfilesSummary,
  DebtStrategyComparison,
  ExtraDebtPaymentPreview,
} from '@/lib/types';

import { Money, Squiggle } from '@/components/privacy/Money';
import { usePrivacy } from '@/components/privacy/PrivacyProvider';

import type { CategorizationReviewCallbacks } from './CategorizationWidgets';

type SaveState = 'idle' | 'saving' | 'done' | 'cancelled' | 'error';

/** Downsample long series so the SVG stays readable. */
function downsamplePoints(
  points: DebtPayoffChartPoint[],
  maxPoints: number,
): DebtPayoffChartPoint[] {
  if (points.length <= maxPoints) {
    return points;
  }
  const result: DebtPayoffChartPoint[] = [];
  const lastIndex = points.length - 1;
  for (let i = 0; i < maxPoints; i += 1) {
    const index =
      i === maxPoints - 1
        ? lastIndex
        : Math.round((i / (maxPoints - 1)) * lastIndex);
    result.push(points[index]!);
  }
  return result;
}

/** SVG balance-over-time chart with shaded interest-savings band. */
function DebtPayoffComparisonChart({
  points,
  interestSavedCents,
}: {
  points: DebtPayoffChartPoint[];
  interestSavedCents: number | null;
}) {
  const sampled = useMemo(() => downsamplePoints(points, 64), [points]);
  const { loaded, isHidden } = usePrivacy();

  if (sampled.length < 2) {
    return null;
  }

  const width = 320;
  const height = 160;
  const pad = { top: 16, right: 12, bottom: 28, left: 44 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const maxBalance = Math.max(
    ...sampled.map(p =>
      Math.max(p.baselineBalanceCents, p.withExtraBalanceCents),
    ),
    1,
  );
  const maxOffset = sampled[sampled.length - 1]!.monthOffset;

  const xAt = (offset: number) =>
    pad.left + (maxOffset === 0 ? 0 : (offset / maxOffset) * innerW);
  const yAt = (balance: number) =>
    pad.top + innerH - (balance / maxBalance) * innerH;

  const baselineLine = sampled
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${xAt(p.monthOffset).toFixed(1)} ${yAt(p.baselineBalanceCents).toFixed(1)}`,
    )
    .join(' ');
  const extraLine = sampled
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${xAt(p.monthOffset).toFixed(1)} ${yAt(p.withExtraBalanceCents).toFixed(1)}`,
    )
    .join(' ');

  const areaPath = [
    ...sampled.map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${xAt(p.monthOffset).toFixed(1)} ${yAt(p.baselineBalanceCents).toFixed(1)}`,
    ),
    ...[...sampled]
      .reverse()
      .map(
        p =>
          `L ${xAt(p.monthOffset).toFixed(1)} ${yAt(p.withExtraBalanceCents).toFixed(1)}`,
      ),
    'Z',
  ].join(' ');

  const startLabel = formatMonthLabel(sampled[0]!.month);
  const endLabel = formatMonthLabel(sampled[sampled.length - 1]!.month);
  const midIndex = Math.floor(sampled.length / 2);
  const mid = sampled[midIndex]!;
  const labelX = xAt(mid.monthOffset);
  const labelY =
    (yAt(mid.baselineBalanceCents) + yAt(mid.withExtraBalanceCents)) / 2;

  return (
    <div className="rounded-xl border border-border bg-background px-2 py-3">
      <div className="mb-2 flex items-center justify-between gap-2 px-2">
        <p className="text-[10px] font-medium uppercase tracking-wide text-muted">
          Balance over time
        </p>
        <div className="flex items-center gap-3 text-[10px] text-muted">
          <span className="flex items-center gap-1">
            <span className="inline-block h-0.5 w-3 bg-muted" /> Current
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-0.5 w-3 bg-mint" /> With extra
          </span>
        </div>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label="Debt balance over time comparing current plan and extra payments"
      >
        <line
          x1={pad.left}
          y1={pad.top + innerH}
          x2={pad.left + innerW}
          y2={pad.top + innerH}
          stroke="currentColor"
          className="text-border"
          strokeWidth={1}
        />
        <line
          x1={pad.left}
          y1={pad.top}
          x2={pad.left}
          y2={pad.top + innerH}
          stroke="currentColor"
          className="text-border"
          strokeWidth={1}
        />
        <path d={areaPath} fill="var(--mint)" fillOpacity={0.18} />
        <path
          d={baselineLine}
          fill="none"
          stroke="var(--muted)"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={extraLine}
          fill="none"
          stroke="var(--mint)"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {interestSavedCents != null && interestSavedCents > 0 ? (
          <g>
            <rect
              x={labelX - 52}
              y={labelY - 10}
              width={104}
              height={20}
              rx={6}
              fill="var(--card)"
              stroke="var(--mint)"
              strokeOpacity={0.4}
            />
            <text
              x={labelX}
              y={labelY + 4}
              textAnchor="middle"
              className="fill-[var(--mint)]"
              style={{ fontSize: 10, fontWeight: 600 }}
            >
              {loaded && !isHidden('spent')
                ? `−${formatMoney(interestSavedCents)} interest`
                : <Squiggle widthChars={formatMoney(interestSavedCents).length} />}
            </text>
          </g>
        ) : null}
        <text
          x={pad.left}
          y={height - 8}
          className="fill-[var(--muted)]"
          style={{ fontSize: 9 }}
        >
          {startLabel}
        </text>
        <text
          x={pad.left + innerW}
          y={height - 8}
          textAnchor="end"
          className="fill-[var(--muted)]"
          style={{ fontSize: 9 }}
        >
          {endLabel}
        </text>
        <text
          x={4}
          y={pad.top + 4}
          className="fill-[var(--muted)]"
          style={{ fontSize: 9 }}
        >
          {loaded && !isHidden('balance')
            ? formatMoney(maxBalance)
            : <Squiggle widthChars={formatMoney(maxBalance).length} />}
        </text>
        <text
          x={4}
          y={pad.top + innerH}
          className="fill-[var(--muted)]"
          style={{ fontSize: 9 }}
        >
          $0
        </text>
      </svg>
    </div>
  );
}

/** Confirm card to persist a proposed debt profile. */
export function DebtProfileConfirmCard({
  data,
  callbacks,
}: {
  data: DebtProfileProposal;
  callbacks?: CategorizationReviewCallbacks;
}) {
  const [state, setState] = useState<SaveState>('idle');
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setState('saving');
    setError(null);
    try {
      const response = await fetch('/api/debt-profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: data.accountId,
          accountName: data.accountName,
          kind: data.kind,
          aprPercent: data.aprPercent,
          plannedPaymentCents: data.plannedPaymentCents,
          paymentCategoryId: data.paymentCategoryId,
          paymentCategoryName: data.paymentCategoryName,
          remainingTermMonths: data.remainingTermMonths,
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? 'Failed to save debt profile');
      }
      setState('done');
      callbacks?.onSendMessage(
        `I saved the debt profile for ${data.accountName} (${data.kind}, ${data.aprPercent}% APR, ${formatMoney(data.plannedPaymentCents)}/mo via ${data.paymentCategoryName}).`,
      );
    } catch (err) {
      setState('error');
      setError(err instanceof Error ? err.message : 'Save failed');
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">
        {state === 'done' ? 'Debt profile saved' : 'Confirm debt profile'}
      </p>
      <div className="flex flex-col gap-1 text-sm text-foreground">
        <p className="font-medium">{data.accountName}</p>
        <p className="flex flex-wrap items-center gap-1 text-xs text-muted">
          Balance
          <Money value={data.currentBalanceCents} field="balance" className="text-xs tabular-nums" />
          · {data.kind}
        </p>
        <p className="flex flex-wrap items-center gap-1 text-xs tabular-nums">
          APR {data.aprPercent}% · Payment
          <Money value={data.plannedPaymentCents} field="balance" className="text-xs tabular-nums" />
          /mo
        </p>
        <p className="text-xs text-muted">
          Envelope: {data.paymentCategoryName}
          {data.remainingTermMonths
            ? ` · ${data.remainingTermMonths} mo remaining`
            : ''}
        </p>
      </div>
      {data.assumptions.length > 0 ? (
        <ul className="list-disc pl-4 text-xs text-muted">
          {data.assumptions.map(item => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
      {error ? <p className="text-xs text-negative">{error}</p> : null}
      {state === 'cancelled' ? (
        <p className="text-xs text-muted">Cancelled — profile not saved.</p>
      ) : null}
      {state === 'idle' || state === 'error' ? (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void save()}
            className="rounded-lg bg-mint px-3 py-2 text-xs font-medium text-white"
          >
            Save profile
          </button>
          <button
            type="button"
            onClick={() => {
              setState('cancelled');
              callbacks?.onSendMessage(
                `I cancelled saving the debt profile for ${data.accountName}.`,
              );
            }}
            className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-muted"
          >
            Cancel
          </button>
        </div>
      ) : null}
      {state === 'saving' ? (
        <p className="text-xs text-muted">Saving…</p>
      ) : null}
    </div>
  );
}

/** Lists debt accounts and profile completeness. */
export function DebtProfilesSummaryCard({
  data,
}: {
  data: DebtProfilesSummary;
}) {
  if (data.debts.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card px-4 py-3">
        <p className="text-sm text-muted">
          No off-budget debt accounts with a negative balance.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">
        Debt profiles
      </p>
      {data.debts.map(debt => (
        <div
          key={debt.accountId}
          className="rounded-xl border border-border bg-card px-4 py-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-foreground">
                {debt.accountName}
              </p>
              <p className="flex items-center gap-1 text-xs tabular-nums text-muted">
                <Money value={debt.balanceCents} field="balance" className="text-xs tabular-nums" />
                owed
              </p>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                debt.complete
                  ? 'bg-mint/15 text-mint'
                  : 'bg-amber-500/15 text-amber-700'
              }`}
            >
              {debt.complete ? 'Ready' : 'Needs setup'}
            </span>
          </div>
          {!debt.complete && debt.missingFields.length > 0 ? (
            <p className="mt-1 text-xs text-muted">
              Missing: {debt.missingFields.join(', ')}
            </p>
          ) : null}
          {debt.profile ? (
            <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-muted">
              {debt.profile.aprPercent}% APR ·
              <Money value={debt.profile.plannedPaymentCents} field="balance" className="text-xs tabular-nums" />
              /mo · {debt.profile.paymentCategoryName}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/** Read-only extra payment payoff preview. */
export function ExtraDebtPaymentCard({
  data,
}: {
  data: ExtraDebtPaymentPreview;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">
        Extra payment preview
      </p>
      <p className="text-sm font-medium text-foreground">{data.accountName}</p>
      <p className="flex flex-wrap items-center gap-1 text-xs text-muted">
        Balance
        <Money value={data.currentBalanceCents} field="balance" className="text-xs tabular-nums" />
        · Plan
        <Money value={data.plannedPaymentCents} field="balance" className="text-xs tabular-nums" />
        +
        <Money value={data.extraPaymentCents} field="balance" className="text-xs tabular-nums" />
        extra
      </p>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-background px-3 py-2">
          <p className="text-[10px] uppercase text-muted">Current plan</p>
          <p className="text-sm tabular-nums">
            {data.baseline.payoffImpossible
              ? 'Never'
              : `${data.baseline.months} mo`}
          </p>
          <p className="flex items-center gap-1 text-xs text-muted">
            Interest
            <Money value={data.baseline.totalInterestCents} field="spent" className="text-xs tabular-nums" />
          </p>
        </div>
        <div className="rounded-lg bg-mint/10 px-3 py-2">
          <p className="text-[10px] uppercase text-muted">With extra</p>
          <p className="text-sm tabular-nums text-mint">
            {data.withExtra.payoffImpossible
              ? 'Never'
              : `${data.withExtra.months} mo`}
          </p>
          <p className="flex items-center gap-1 text-xs text-muted">
            Interest
            <Money value={data.withExtra.totalInterestCents} field="spent" className="text-xs tabular-nums" />
          </p>
        </div>
      </div>
      {data.chartPoints.length >= 2 ? (
        <DebtPayoffComparisonChart
          points={data.chartPoints}
          interestSavedCents={data.interestSavedCents}
        />
      ) : null}
      {data.monthsSaved != null ? (
        <p className="text-xs text-mint">
          Saves {data.monthsSaved} month{data.monthsSaved === 1 ? '' : 's'}
          {data.interestSavedCents != null
            ? ` and ${formatMoney(data.interestSavedCents)} interest`
            : ''}
        </p>
      ) : null}
      {data.assumptions.map(item => (
        <p key={item} className="text-xs text-muted">
          {item}
        </p>
      ))}
    </div>
  );
}

/** Read-only avalanche / snowball / current comparison. */
export function DebtStrategyComparisonCard({
  data,
}: {
  data: DebtStrategyComparison;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="flex flex-wrap items-center gap-1 text-xs font-medium uppercase tracking-wide text-muted">
        Strategy comparison ·
        <Money value={data.extraPaymentCents} field="balance" className="text-xs tabular-nums" />
        extra / mo
      </p>
      {data.strategies.map(row => (
        <div
          key={row.strategy}
          className="rounded-xl border border-border bg-card px-4 py-3"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium capitalize text-foreground">
              {row.strategy}
            </p>
            <p className="text-sm tabular-nums text-mint">
              {row.payoffImpossible
                ? 'Impossible'
                : `${row.monthsToDebtFree} mo`}
            </p>
          </div>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted">
            Interest
            <Money value={row.totalInterestCents} field="spent" className="text-xs tabular-nums" />
          </p>
          {row.order.length > 0 ? (
            <p className="mt-1 text-xs text-muted">
              Order: {row.order.map(d => d.name).join(' → ')}
            </p>
          ) : null}
        </div>
      ))}
      {data.assumptions.map(item => (
        <p key={item} className="text-xs text-muted">
          {item}
        </p>
      ))}
    </div>
  );
}
