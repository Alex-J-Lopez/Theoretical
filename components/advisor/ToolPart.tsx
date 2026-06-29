import type { ToolUIPart } from 'ai';

import { BudgetSummaryCards } from '@/components/BudgetSummary';
import { EnvelopeRow } from '@/components/EnvelopeRow';
import type { BudgetData, EnvelopeLookupResult } from '@/lib/types';

type AdvisorToolPart = ToolUIPart;

type ToolPartProps = {
  part: AdvisorToolPart;
};

/** Loading placeholder shown while a tool call is in progress. */
function ToolLoading({ label }: { label: string }) {
  return <p className="text-xs text-muted">{label}</p>;
}

/** Error state for a failed tool invocation. */
function ToolError({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-negative/30 bg-negative/10 px-3 py-2">
      <p className="text-xs text-negative">{message}</p>
    </div>
  );
}

/** Renders getBudgetOverview tool output with summary cards and envelope lists. */
function BudgetOverviewResult({ data }: { data: BudgetData }) {
  const overspent = data.envelopes.filter(envelope => envelope.balance < 0);

  return (
    <div className="flex flex-col gap-3">
      <BudgetSummaryCards summary={data.summary} />
      {overspent.length > 0 && (
        <div className="overflow-hidden rounded-xl bg-card">
          <h3 className="border-b border-border px-4 py-2 text-xs font-semibold uppercase tracking-wide text-negative">
            Overspent
          </h3>
          <div className="divide-y divide-border">
            {overspent.map(envelope => (
              <EnvelopeRow key={envelope.id} envelope={envelope} />
            ))}
          </div>
        </div>
      )}
      <div className="overflow-hidden rounded-xl bg-card">
        <h3 className="border-b border-border px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
          Envelopes
        </h3>
        <div className="divide-y divide-border">
          {data.envelopes.slice(0, 8).map(envelope => (
            <EnvelopeRow key={envelope.id} envelope={envelope} />
          ))}
        </div>
        {data.envelopes.length > 8 && (
          <p className="px-4 py-2 text-xs text-muted">
            +{data.envelopes.length - 8} more envelopes
          </p>
        )}
      </div>
    </div>
  );
}

/** Renders getEnvelopeStatus tool output as an envelope row or name suggestions. */
function EnvelopeStatusResult({ result }: { result: EnvelopeLookupResult }) {
  if (result.found) {
    return (
      <div className="overflow-hidden rounded-xl bg-card">
        <EnvelopeRow envelope={result.envelope} />
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <p className="text-sm text-foreground">{result.error}</p>
      {result.suggestions.length > 0 && (
        <p className="mt-2 text-xs text-muted">
          Did you mean: {result.suggestions.join(', ')}?
        </p>
      )}
    </div>
  );
}

/**
 * Maps AI SDK tool UI parts to budget components (generative UI).
 */
export function ToolPart({ part }: ToolPartProps) {
  if (part.type === 'tool-getBudgetOverview') {
    switch (part.state) {
      case 'input-streaming':
      case 'input-available':
        return <ToolLoading label="Checking budget overview…" />;
      case 'output-available':
        return <BudgetOverviewResult data={part.output as BudgetData} />;
      case 'output-error':
        return <ToolError message={part.errorText} />;
      default:
        return null;
    }
  }

  if (part.type === 'tool-getEnvelopeStatus') {
    switch (part.state) {
      case 'input-streaming':
      case 'input-available':
        return <ToolLoading label="Looking up envelope…" />;
      case 'output-available':
        return (
          <EnvelopeStatusResult
            result={part.output as EnvelopeLookupResult}
          />
        );
      case 'output-error':
        return <ToolError message={part.errorText} />;
      default:
        return null;
    }
  }

  return null;
}
