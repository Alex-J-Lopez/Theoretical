import * as api from '@actual-app/api';

import { ensureConnected } from './actual';
import { syncActual } from './sync';
import type { CategorizationApplyItem, CategorizationApplyResult } from './types';

/**
 * Applies category assignments to transactions and syncs with Actual.
 */
export async function applyCategorizations(
  items: CategorizationApplyItem[],
): Promise<CategorizationApplyResult> {
  await ensureConnected();

  const failed: CategorizationApplyResult['failed'] = [];
  let applied = 0;

  for (const item of items) {
    try {
      await api.updateTransaction(item.transactionId, {
        category: item.categoryId,
      });
      applied += 1;
    } catch (err) {
      failed.push({
        transactionId: item.transactionId,
        error: err instanceof Error ? err.message : 'Update failed',
      });
    }
  }

  if (applied > 0) {
    await syncActual({ force: true });
  }

  return { applied, failed };
}
