import type { ToolUIPart } from 'ai';

import type { BudgetData, EnvelopeLookupResult } from '@/lib/types';

import {
  AccountDetailCard,
  AccountVault,
  CategoryTransactionsCard,
  PayeeLeaderboardCard,
  TransactionFeed,
} from './generative/AccountWidgets';
import {
  BudgetHealthBadge,
  BudgetOverviewResult,
  EnvelopeStatusResult,
  ErrorCard,
  OverspendingAlert,
  ToBudgetGauge,
} from './generative/BudgetWidgets';
import { CategoryRankingCard } from './generative/CategoryRankingCard';
import {
  BudgetUtilizationBar,
  IncomeVsExpensesBar,
  SpendingBreakdownChart,
} from './generative/ChartWidgets';
import {
  CompareEnvelopesCard,
  EnvelopeProgressGrid,
  SpendingPaceCard,
} from './generative/ProgressWidgets';
import {
  BudgetDigestCard,
  MonthComparisonCard,
} from './generative/InsightWidgets';
import {
  CategorizationApplyResultCard,
  CategorizationReviewCard,
  UncategorizedTransactionsCard,
} from './generative/CategorizationWidgets';
import {
  CategorizationSuggestionCard,
  CoverOverspendingPreviewCard,
  ReallocationPreviewCard,
} from './generative/PreviewWidgets';
import {
  DebtProfileConfirmCard,
  DebtProfilesSummaryCard,
  DebtStrategyComparisonCard,
  ExtraDebtPaymentCard,
} from './generative/DebtWidgets';
import type { CategorizationReviewCallbacks } from './advisor-tool-callbacks';

type AdvisorToolPart = ToolUIPart;

type ToolPartProps = {
  part: AdvisorToolPart;
  callbacks?: CategorizationReviewCallbacks;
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

type ErrorOutput = {
  error: string;
  suggestions?: string[];
};

/** Returns true if tool output is an error object. */
function isErrorOutput(output: unknown): output is ErrorOutput {
  return (
    typeof output === 'object' &&
    output !== null &&
    'error' in output &&
    typeof (output as ErrorOutput).error === 'string'
  );
}

const LOADING_LABELS: Record<string, string> = {
  getBudgetOverview: 'Checking budget overview…',
  getEnvelopeStatus: 'Looking up envelope…',
  getOverspendingSummary: 'Checking overspending…',
  getToBudgetStatus: 'Checking to-budget…',
  getBudgetHealth: 'Assessing budget health…',
  getEnvelopeProgress: 'Loading envelope progress…',
  compareEnvelopes: 'Comparing envelopes…',
  getSpendingPace: 'Calculating spending pace…',
  getTopSpendingCategories: 'Ranking categories…',
  getAccounts: 'Loading accounts…',
  getRecentTransactions: 'Loading transactions…',
  getAccountSummary: 'Loading account…',
  getCategoryTransactions: 'Loading category transactions…',
  getTopPayees: 'Ranking payees…',
  getSpendingBreakdown: 'Building spending breakdown…',
  getIncomeVsExpenses: 'Comparing income and expenses…',
  getBudgetUtilization: 'Calculating budget utilization…',
  compareMonths: 'Comparing months…',
  getBudgetDigest: 'Building month digest…',
  previewReallocation: 'Previewing reallocation…',
  previewCoverOverspending: 'Previewing cover…',
  suggestCategory: 'Suggesting category…',
  getUncategorizedTransactions: 'Finding uncategorized transactions…',
  proposeCategorizations: 'Proposing categorizations…',
  applyCategorizations: 'Applying categorizations…',
  getDebtProfiles: 'Loading debt profiles…',
  proposeDebtProfile: 'Drafting debt profile…',
  previewExtraDebtPayment: 'Simulating extra payment…',
  compareDebtStrategies: 'Comparing debt strategies…',
};

/** Renders tool output based on tool name. */
function ToolOutput({
  toolName,
  output,
  callbacks,
}: {
  toolName: string;
  output: unknown;
  callbacks?: CategorizationReviewCallbacks;
}) {
  if (isErrorOutput(output)) {
    return (
      <ErrorCard message={output.error} suggestions={output.suggestions} />
    );
  }

  switch (toolName) {
    case 'getBudgetOverview':
      return <BudgetOverviewResult data={output as BudgetData} />;
    case 'getEnvelopeStatus':
      return (
        <EnvelopeStatusResult result={output as EnvelopeLookupResult} />
      );
    case 'getOverspendingSummary':
      return (
        <OverspendingAlert
          data={output as import('@/lib/types').OverspendingSummary}
        />
      );
    case 'getToBudgetStatus':
      return (
        <ToBudgetGauge data={output as import('@/lib/types').ToBudgetStatus} />
      );
    case 'getBudgetHealth':
      return (
        <BudgetHealthBadge
          data={output as import('@/lib/types').BudgetHealth}
        />
      );
    case 'getEnvelopeProgress':
      return (
        <EnvelopeProgressGrid
          data={output as import('@/lib/types').EnvelopeProgress}
        />
      );
    case 'compareEnvelopes':
      return (
        <CompareEnvelopesCard
          data={output as import('@/lib/types').EnvelopeComparison}
        />
      );
    case 'getSpendingPace': {
      const result = output as
        | import('@/lib/types').SpendingPace
        | EnvelopeLookupResult;
      if ('found' in result && !result.found) {
        return <EnvelopeStatusResult result={result} />;
      }
      return (
        <SpendingPaceCard
          data={result as import('@/lib/types').SpendingPace}
        />
      );
    }
    case 'getTopSpendingCategories':
      return (
        <CategoryRankingCard
          data={output as import('@/lib/types').CategoryRanking}
        />
      );
    case 'getAccounts':
      return (
        <AccountVault data={output as import('@/lib/types').AccountsSummary} />
      );
    case 'getRecentTransactions':
      return (
        <TransactionFeed
          transactions={
            (output as import('@/lib/types').RecentTransactions).transactions
          }
        />
      );
    case 'getAccountSummary':
      return (
        <AccountDetailCard
          data={output as import('@/lib/types').AccountDetail}
        />
      );
    case 'getCategoryTransactions': {
      const result = output as
        | import('@/lib/types').CategoryTransactions
        | EnvelopeLookupResult;
      if ('found' in result && !result.found) {
        return <EnvelopeStatusResult result={result} />;
      }
      return (
        <CategoryTransactionsCard
          data={result as import('@/lib/types').CategoryTransactions}
        />
      );
    }
    case 'getTopPayees':
      return (
        <PayeeLeaderboardCard
          data={output as import('@/lib/types').PayeeLeaderboard}
        />
      );
    case 'getSpendingBreakdown':
      return (
        <SpendingBreakdownChart
          data={output as import('@/lib/types').SpendingBreakdown}
        />
      );
    case 'getIncomeVsExpenses':
      return (
        <IncomeVsExpensesBar
          data={output as import('@/lib/types').IncomeVsExpenses}
        />
      );
    case 'getBudgetUtilization':
      return (
        <BudgetUtilizationBar
          data={output as import('@/lib/types').BudgetUtilization}
        />
      );
    case 'compareMonths':
      return (
        <MonthComparisonCard
          data={output as import('@/lib/types').MonthComparison}
        />
      );
    case 'getBudgetDigest':
      return (
        <BudgetDigestCard
          data={output as import('@/lib/types').BudgetDigest}
        />
      );
    case 'previewReallocation':
      return (
        <ReallocationPreviewCard
          data={output as import('@/lib/types').ReallocationPreview}
          callbacks={callbacks}
        />
      );
    case 'previewCoverOverspending': {
      const result = output as
        | import('@/lib/types').CoverOverspendingPreview
        | EnvelopeLookupResult;
      if ('found' in result && !result.found) {
        return <EnvelopeStatusResult result={result} />;
      }
      return (
        <CoverOverspendingPreviewCard
          data={result as import('@/lib/types').CoverOverspendingPreview}
          callbacks={callbacks}
        />
      );
    }
    case 'suggestCategory':
      return (
        <CategorizationSuggestionCard
          data={output as import('@/lib/types').CategorizationSuggestion}
        />
      );
    case 'getUncategorizedTransactions':
      return (
        <UncategorizedTransactionsCard
          data={output as import('@/lib/types').UncategorizedTransactions}
        />
      );
    case 'proposeCategorizations':
      return (
        <CategorizationReviewCard
          data={output as import('@/lib/types').CategorizationBatch}
          callbacks={callbacks}
        />
      );
    case 'applyCategorizations':
      return (
        <CategorizationApplyResultCard
          data={output as import('@/lib/types').CategorizationApplyResult}
        />
      );
    case 'getDebtProfiles':
      return (
        <DebtProfilesSummaryCard
          data={output as import('@/lib/types').DebtProfilesSummary}
        />
      );
    case 'proposeDebtProfile':
      return (
        <DebtProfileConfirmCard
          data={output as import('@/lib/types').DebtProfileProposal}
          callbacks={callbacks}
        />
      );
    case 'previewExtraDebtPayment':
      return (
        <ExtraDebtPaymentCard
          data={output as import('@/lib/types').ExtraDebtPaymentPreview}
        />
      );
    case 'compareDebtStrategies':
      return (
        <DebtStrategyComparisonCard
          data={output as import('@/lib/types').DebtStrategyComparison}
        />
      );
    default:
      return null;
  }
}

/**
 * Maps AI SDK tool UI parts to budget components (generative UI).
 */
export function ToolPart({ part, callbacks }: ToolPartProps) {
  if (!part.type.startsWith('tool-')) {
    return null;
  }

  const toolName = part.type.replace(/^tool-/, '');
  const loadingLabel = LOADING_LABELS[toolName] ?? 'Loading…';

  switch (part.state) {
    case 'input-streaming':
    case 'input-available':
      return <ToolLoading label={loadingLabel} />;
    case 'output-available':
      return (
        <ToolOutput
          toolName={toolName}
          output={part.output}
          callbacks={callbacks}
        />
      );
    case 'output-error':
      return <ToolError message={part.errorText} />;
    default:
      return null;
  }
}
