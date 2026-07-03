import * as api from '@actual-app/api';

import { resolveMonth } from './month';
import type { BudgetData, Envelope } from './types';

export type { BudgetData, BudgetSummary, Envelope } from './types';

type BudgetCategory = {
  id: string;
  name: string;
  budgeted?: number;
  spent?: number;
  balance?: number;
};

type BudgetGroup = {
  id: string;
  name: string;
  is_income?: boolean;
  categories?: BudgetCategory[];
};

let ready: Promise<void> | null = null;

/** Loads Actual connection settings from environment variables. */
function getConfig() {
  const syncId = process.env.ACTUAL_SYNC_ID;
  if (!syncId) {
    throw new Error(
      'Missing ACTUAL_SYNC_ID. Set it in .env.local (Settings → Advanced → Sync ID).',
    );
  }

  return {
    syncId,
    dataDir: process.env.ACTUAL_DATA_DIR ?? '.data',
    serverURL: process.env.ACTUAL_SERVER_URL ?? 'http://localhost:5006',
    password: process.env.ACTUAL_PASSWORD ?? '',
    encryptPassword: process.env.ACTUAL_ENCRYPT_PASSWORD,
  };
}

/** Ensures a single shared connection to Actual is initialized and synced. */
export function ensureConnected() {
  if (!ready) {
    ready = (async () => {
      const { dataDir, serverURL, password, syncId, encryptPassword } =
        getConfig();

      await api.init({ dataDir, serverURL, password });
      await api.downloadBudget(syncId, {
        password: encryptPassword || undefined,
      });
      await api.sync();
    })();
  }
  return ready;
}

/** Clears the cached connection so the next request re-initializes. */
export function resetConnection() {
  ready = null;
}

/** Forces a fresh connection and sync to Actual. */
export async function connect() {
  resetConnection();
  await ensureConnected();
}

/**
 * Fetches a month's budget and maps expense categories to envelopes.
 * Defaults to the current calendar month when `month` is omitted.
 */
export async function getBudgetForMonth(month?: string): Promise<BudgetData> {
  await ensureConnected();

  const resolvedMonth = resolveMonth(month);
  const raw = await api.getBudgetMonth(resolvedMonth);
  const groups = raw.categoryGroups as BudgetGroup[];

  const envelopes: Envelope[] = groups
    .filter(group => !group.is_income)
    .flatMap(group =>
      (group.categories ?? []).map(cat => ({
        id: cat.id,
        name: cat.name,
        groupId: group.id,
        groupName: group.name,
        budgeted: cat.budgeted ?? 0,
        spent: cat.spent ?? 0,
        balance: cat.balance ?? 0,
      })),
    );

  return {
    month: resolvedMonth,
    summary: {
      toBudget: raw.toBudget,
      totalBudgeted: raw.totalBudgeted,
      totalSpent: raw.totalSpent,
      totalBalance: raw.totalBalance,
      totalIncome: raw.totalIncome,
    },
    envelopes,
  };
}

/** Fetches the current month's budget (convenience wrapper). */
export async function getCurrentMonthBudget(): Promise<BudgetData> {
  return getBudgetForMonth();
}
