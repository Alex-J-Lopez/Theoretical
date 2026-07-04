import * as api from '@actual-app/api';

import { getUncategorizedTransactionIds } from './advisor-data';
import {
  getNotificationStatus,
  resetNotificationState,
  updateAfterSync,
} from './categorization-notifications';
import { ensureConnected } from './actual';
import type { CategorizationNotificationStatus } from './types';

let isFirstSync = true;
let lastSyncAt = 0;

const MIN_SYNC_INTERVAL_MS = 30_000;

/**
 * Syncs with the Actual server and checks for newly uncategorized transactions.
 * Throttles repeated calls unless `force` is true.
 */
export async function syncActual(
  options: { force?: boolean } = {},
): Promise<CategorizationNotificationStatus> {
  const now = Date.now();
  if (!options.force && now - lastSyncAt < MIN_SYNC_INTERVAL_MS) {
    return getNotificationStatus();
  }

  await ensureConnected();
  await api.sync();

  const ids = await getUncategorizedTransactionIds();
  const status = await updateAfterSync(ids, { isFirstSync });
  isFirstSync = false;
  lastSyncAt = Date.now();

  return status;
}

/** Resets first-sync tracking when reconnecting to Actual. */
export async function resetSyncState() {
  isFirstSync = true;
  lastSyncAt = 0;
  await resetNotificationState();
}
