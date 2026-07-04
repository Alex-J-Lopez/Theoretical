import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { currentMonth } from './month';
import type { CategorizationNotificationStatus } from './types';

type CategorizationState = {
  baselineUncategorizedIds: string[];
  pending: {
    month: string;
    transactionIds: string[];
    detectedAt: string;
  } | null;
};

let memoryState: CategorizationState | null = null;

/** Returns the path to the persisted categorization notification state file. */
function getStatePath() {
  const dataDir = process.env.ACTUAL_DATA_DIR ?? '.data';
  return path.join(dataDir, 'categorization-state.json');
}

/** Loads categorization state from disk, falling back to an empty baseline. */
async function loadState(): Promise<CategorizationState> {
  if (memoryState) {
    return memoryState;
  }

  try {
    const raw = await readFile(getStatePath(), 'utf8');
    memoryState = JSON.parse(raw) as CategorizationState;
    return memoryState;
  } catch {
    memoryState = {
      baselineUncategorizedIds: [],
      pending: null,
    };
    return memoryState;
  }
}

/** Persists categorization state to disk. */
async function saveState(state: CategorizationState) {
  memoryState = state;
  const filePath = getStatePath();
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(state, null, 2), 'utf8');
}

/** Maps persisted state to an API-friendly notification payload. */
export function toNotificationStatus(
  state: CategorizationState,
): CategorizationNotificationStatus {
  const pendingIds = state.pending?.transactionIds ?? [];

  return {
    pending: pendingIds.length > 0,
    count: pendingIds.length,
    month: state.pending?.month ?? currentMonth(),
    transactionIds: pendingIds,
  };
}

/** Returns the current pending categorization notification without syncing. */
export async function getNotificationStatus(): Promise<CategorizationNotificationStatus> {
  const state = await loadState();
  return toNotificationStatus(state);
}

/**
 * Updates notification state after a sync with the current uncategorized IDs.
 * On the first sync, records a baseline without creating a notification.
 */
export async function updateAfterSync(
  currentUncategorizedIds: string[],
  options: { isFirstSync: boolean },
): Promise<CategorizationNotificationStatus> {
  const state = await loadState();
  const month = currentMonth();
  const currentSet = new Set(currentUncategorizedIds);

  if (options.isFirstSync) {
    state.baselineUncategorizedIds = currentUncategorizedIds;
    state.pending = null;
    await saveState(state);
    return toNotificationStatus(state);
  }

  const baselineSet = new Set(state.baselineUncategorizedIds);
  const newlyAppeared = currentUncategorizedIds.filter(id => !baselineSet.has(id));

  let pendingIds = state.pending?.transactionIds ?? [];
  pendingIds = pendingIds.filter(id => currentSet.has(id));

  if (newlyAppeared.length > 0) {
    const merged = new Set([...pendingIds, ...newlyAppeared]);
    pendingIds = [...merged];
  }

  state.baselineUncategorizedIds = currentUncategorizedIds;
  state.pending =
    pendingIds.length > 0
      ? {
          month,
          transactionIds: pendingIds,
          detectedAt: new Date().toISOString(),
        }
      : null;

  await saveState(state);
  return toNotificationStatus(state);
}

/** Clears the pending notification without changing the sync baseline. */
export async function dismissNotification(): Promise<CategorizationNotificationStatus> {
  const state = await loadState();
  state.pending = null;
  await saveState(state);
  return toNotificationStatus(state);
}

/** Resets persisted notification state (used when reconnecting to Actual). */
export async function resetNotificationState() {
  memoryState = null;
  try {
    await writeFile(
      getStatePath(),
      JSON.stringify(
        { baselineUncategorizedIds: [], pending: null } satisfies CategorizationState,
        null,
        2,
      ),
      'utf8',
    );
  } catch {
    // State file may not exist yet on first connect.
  }
  memoryState = {
    baselineUncategorizedIds: [],
    pending: null,
  };
}
