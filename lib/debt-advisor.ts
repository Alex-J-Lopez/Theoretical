import { getBudgetForMonth } from './actual';
import { findEnvelope, getAccountsSummary } from './advisor-data';
import { alignPayoffSeries, compareStrategies, simulatePayoff } from './debt-math';
import { getDebtProfile, loadDebtProfiles } from './debt-profiles';
import { currentMonth, shiftMonth } from './month';
import type {
  DebtKind,
  DebtPayoffChartPoint,
  DebtProfileNeededError,
  DebtProfileProposal,
  DebtProfilesSummary,
  DebtProfileStatus,
  DebtStrategyComparison,
  ExtraDebtPaymentPreview,
} from './types';

export const REVOLVING_NO_NEW_CHARGES =
  'Revolving debts assume no new charges during payoff.';

const PROFILE_FIELDS = [
  'kind',
  'aprPercent',
  'plannedPaymentCents',
  'paymentCategoryId',
] as const;

/**
 * Lists off-budget debt accounts (negative balance) merged with stored profiles.
 */
export async function getDebtProfilesSummary(): Promise<DebtProfilesSummary> {
  const [{ accounts }, file] = await Promise.all([
    getAccountsSummary(),
    loadDebtProfiles(),
  ]);

  const debtAccounts = accounts.filter(isOffBudgetDebtAccount);

  const debts: DebtProfileStatus[] = debtAccounts.map(account => {
    const profile = file.profiles[account.id] ?? null;
    const missingFields: string[] = [];
    if (!profile) {
      missingFields.push(...PROFILE_FIELDS, 'paymentCategoryName');
    } else {
      if (!profile.kind) missingFields.push('kind');
      if (!(profile.aprPercent >= 0)) missingFields.push('aprPercent');
      if (!(profile.plannedPaymentCents > 0)) {
        missingFields.push('plannedPaymentCents');
      }
      if (!profile.paymentCategoryId) missingFields.push('paymentCategoryId');
    }

    return {
      accountId: account.id,
      accountName: account.name,
      balanceCents: Math.abs(account.balance),
      complete: missingFields.length === 0,
      missingFields,
      profile,
    };
  });

  return { debts };
}

type ProposeArgs = {
  accountName: string;
  kind: DebtKind;
  aprPercent: number;
  plannedPaymentDollars: number;
  paymentCategoryName: string;
  remainingTermMonths?: number;
};

/**
 * Builds a debt profile draft for the confirm card (does not write).
 */
export async function proposeDebtProfile(
  args: ProposeArgs,
): Promise<DebtProfileProposal | { error: string; suggestions?: string[] }> {
  const { accounts } = await getAccountsSummary();
  const accountResult = findDebtAccount(accounts, args.accountName);
  if ('error' in accountResult) {
    return accountResult;
  }

  const budget = await getBudgetForMonth();
  const categoryResult = findEnvelope(
    budget.envelopes,
    args.paymentCategoryName,
  );
  if (!categoryResult.found) {
    return {
      error: categoryResult.error,
      suggestions: categoryResult.suggestions,
    };
  }

  if (args.aprPercent < 0) {
    return { error: 'APR must be zero or positive.' };
  }
  if (!(args.plannedPaymentDollars > 0)) {
    return { error: 'Planned payment must be greater than zero.' };
  }

  const assumptions: string[] = [];
  if (args.kind === 'revolving') {
    assumptions.push(REVOLVING_NO_NEW_CHARGES);
  }

  return {
    accountId: accountResult.account.id,
    accountName: accountResult.account.name,
    kind: args.kind,
    aprPercent: args.aprPercent,
    plannedPaymentCents: Math.round(args.plannedPaymentDollars * 100),
    paymentCategoryId: categoryResult.envelope.id,
    paymentCategoryName: categoryResult.envelope.name,
    remainingTermMonths: args.remainingTermMonths,
    currentBalanceCents: Math.abs(accountResult.account.balance),
    assumptions,
  };
}

/**
 * Compares baseline vs extra monthly payment payoff for one debt.
 */
export async function previewExtraDebtPayment(
  accountName: string,
  extraPaymentDollars: number,
): Promise<
  | ExtraDebtPaymentPreview
  | DebtProfileNeededError
  | { error: string; suggestions?: string[] }
> {
  const resolved = await resolveCompleteDebt(accountName);
  if (!resolved.ok) {
    if ('needsProfile' in resolved && resolved.needsProfile) {
      return {
        error: resolved.error,
        needsProfile: true,
        accountName: resolved.accountName,
        missingFields: resolved.missingFields,
      };
    }
    return {
      error: resolved.error,
      suggestions: 'suggestions' in resolved ? resolved.suggestions : undefined,
    };
  }

  const { account, profile, balanceCents } = resolved;
  const extraPaymentCents = Math.round(extraPaymentDollars * 100);
  if (extraPaymentCents < 0) {
    return { error: 'Extra payment cannot be negative.' };
  }

  const baseline = simulatePayoff({
    balanceCents,
    aprPercent: profile.aprPercent,
    paymentCents: profile.plannedPaymentCents,
  });
  const withExtra = simulatePayoff({
    balanceCents,
    aprPercent: profile.aprPercent,
    paymentCents: profile.plannedPaymentCents + extraPaymentCents,
  });

  const assumptions: string[] = [];
  if (profile.kind === 'revolving') {
    assumptions.push(REVOLVING_NO_NEW_CHARGES);
  }

  const monthsSaved =
    !baseline.payoffImpossible && !withExtra.payoffImpossible
      ? baseline.months - withExtra.months
      : null;
  const interestSavedCents =
    !baseline.payoffImpossible && !withExtra.payoffImpossible
      ? baseline.totalInterestCents - withExtra.totalInterestCents
      : null;

  let chartPoints: DebtPayoffChartPoint[] = [];
  if (!baseline.payoffImpossible && !withExtra.payoffImpossible) {
    const start = currentMonth();
    chartPoints = alignPayoffSeries(
      baseline.balanceSeries,
      withExtra.balanceSeries,
    ).map(point => ({
      month: shiftMonth(start, point.monthOffset),
      monthOffset: point.monthOffset,
      baselineBalanceCents: point.baselineBalanceCents,
      withExtraBalanceCents: point.withExtraBalanceCents,
    }));
  }

  return {
    accountId: account.id,
    accountName: account.name,
    kind: profile.kind,
    currentBalanceCents: balanceCents,
    plannedPaymentCents: profile.plannedPaymentCents,
    extraPaymentCents,
    baseline: {
      months: baseline.months,
      totalInterestCents: baseline.totalInterestCents,
      payoffImpossible: baseline.payoffImpossible,
    },
    withExtra: {
      months: withExtra.months,
      totalInterestCents: withExtra.totalInterestCents,
      payoffImpossible: withExtra.payoffImpossible,
    },
    monthsSaved,
    interestSavedCents,
    chartPoints,
    assumptions,
  };
}

/**
 * Compares current vs avalanche vs snowball for all complete debt profiles.
 */
export async function compareDebtStrategies(
  extraPaymentDollars: number,
): Promise<DebtStrategyComparison | { error: string }> {
  const summary = await getDebtProfilesSummary();
  const complete = summary.debts.filter(d => d.complete && d.profile);

  if (complete.length === 0) {
    return {
      error:
        'No complete debt profiles found. Use proposeDebtProfile to save APR, planned payment, and payment envelope for each off-budget debt.',
    };
  }

  const extraPaymentCents = Math.round(extraPaymentDollars * 100);
  if (extraPaymentCents < 0) {
    return { error: 'Extra payment cannot be negative.' };
  }

  const strategyDebts = complete.map(d => ({
    id: d.accountId,
    name: d.accountName,
    balanceCents: d.balanceCents,
    aprPercent: d.profile!.aprPercent,
    paymentCents: d.profile!.plannedPaymentCents,
  }));

  const rows = compareStrategies(strategyDebts, extraPaymentCents);
  const nameById = new Map(complete.map(d => [d.accountId, d.accountName]));

  const assumptions: string[] = [];
  if (complete.some(d => d.profile!.kind === 'revolving')) {
    assumptions.push(REVOLVING_NO_NEW_CHARGES);
  }

  return {
    extraPaymentCents,
    strategies: rows.map(row => ({
      strategy: row.strategy,
      monthsToDebtFree: row.monthsToDebtFree,
      totalInterestCents: row.totalInterestCents,
      payoffImpossible: row.payoffImpossible,
      order: row.order.map(id => ({
        id,
        name: nameById.get(id) ?? id,
      })),
    })),
    assumptions,
  };
}

async function resolveCompleteDebt(accountName: string): Promise<
  | {
      ok: true;
      account: { id: string; name: string; balance: number; offbudget?: boolean };
      profile: import('./types').DebtProfile;
      balanceCents: number;
    }
  | ({ ok: false } & ({ error: string; suggestions?: string[] } | DebtProfileNeededError))
> {
  const { accounts } = await getAccountsSummary();
  const accountResult = findDebtAccount(accounts, accountName);
  if ('error' in accountResult) {
    return { ok: false, ...accountResult };
  }

  const profile = await getDebtProfile(accountResult.account.id);
  if (!profile) {
    return {
      ok: false,
      error: `No debt profile saved for "${accountResult.account.name}". Ask the user for kind, APR, planned monthly payment, and payment envelope, then call proposeDebtProfile.`,
      needsProfile: true as const,
      accountName: accountResult.account.name,
      missingFields: [...PROFILE_FIELDS, 'paymentCategoryName'],
    };
  }

  const missingFields: string[] = [];
  if (!(profile.aprPercent >= 0)) missingFields.push('aprPercent');
  if (!(profile.plannedPaymentCents > 0)) {
    missingFields.push('plannedPaymentCents');
  }
  if (!profile.paymentCategoryId) missingFields.push('paymentCategoryId');

  if (missingFields.length > 0) {
    return {
      ok: false,
      error: `Debt profile for "${accountResult.account.name}" is incomplete.`,
      needsProfile: true as const,
      accountName: accountResult.account.name,
      missingFields,
    };
  }

  return {
    ok: true,
    account: accountResult.account,
    profile,
    balanceCents: Math.abs(accountResult.account.balance),
  };
}

function findDebtAccount(
  accounts: Array<{
    id: string;
    name: string;
    balance: number;
    offbudget?: boolean;
  }>,
  accountName: string,
):
  | { account: { id: string; name: string; balance: number; offbudget?: boolean } }
  | { error: string; suggestions?: string[] } {
  const query = accountName.trim().toLowerCase();
  if (!query) {
    return { error: 'Account name is required.' };
  }

  const candidates = accounts.filter(isOffBudgetDebtAccount);
  const exact = candidates.find(a => a.name.toLowerCase() === query);
  if (exact) {
    return { account: exact };
  }

  const partial = candidates.filter(a => a.name.toLowerCase().includes(query));
  if (partial.length === 1) {
    return { account: partial[0] };
  }
  if (partial.length > 1) {
    return {
      error: `Multiple accounts match "${accountName}".`,
      suggestions: partial.slice(0, 3).map(a => a.name),
    };
  }

  const suggestions = candidates
    .filter(a => a.name.toLowerCase().includes(query.split(/\s+/)[0] ?? ''))
    .slice(0, 3)
    .map(a => a.name);

  return {
    error: `No off-budget debt account found matching "${accountName}".`,
    suggestions: suggestions.length > 0 ? suggestions : undefined,
  };
}

/**
 * Off-budget accounts with a negative balance (amount owed).
 * Positive/zero off-budget accounts are not debts.
 */
export function isOffBudgetDebtAccount(account: {
  offbudget?: boolean;
  balance: number;
}): boolean {
  return Boolean(account.offbudget) && account.balance < 0;
}
