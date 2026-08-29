import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
  bumpPlannedPayment,
  findProfileByPaymentCategory,
  getDebtProfile,
  getDebtProfilesPath,
  loadDebtProfiles,
  plannedPaymentIncreaseFromReallocation,
  setDebtProfilesDataDirForTests,
  upsertDebtProfile,
} from './debt-profiles';
import type { DebtProfile } from './types';

function sampleProfile(overrides: Partial<DebtProfile> = {}): DebtProfile {
  return {
    accountId: 'acc-1',
    accountName: 'Car Loan',
    kind: 'installment',
    aprPercent: 6.9,
    plannedPaymentCents: 30_000,
    paymentCategoryId: 'cat-1',
    paymentCategoryName: 'Car Loan',
    remainingTermMonths: 48,
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('debt-profiles', () => {
  let tempDir: string;

  afterEach(async () => {
    setDebtProfilesDataDirForTests(null);
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('resolves path under theoretical/', () => {
    expect(getDebtProfilesPath('/tmp/data')).toBe(
      path.join('/tmp/data', 'theoretical', 'debt-profiles.json'),
    );
  });

  it('loads empty file when missing', async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), 'debt-profiles-'));
    setDebtProfilesDataDirForTests(tempDir);
    const file = await loadDebtProfiles();
    expect(file).toEqual({ version: 1, profiles: {} });
  });

  it('upserts and reads a profile', async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), 'debt-profiles-'));
    setDebtProfilesDataDirForTests(tempDir);

    const saved = await upsertDebtProfile(sampleProfile());
    expect(saved.accountId).toBe('acc-1');

    const loaded = await getDebtProfile('acc-1');
    expect(loaded?.aprPercent).toBe(6.9);
    expect(loaded?.plannedPaymentCents).toBe(30_000);
  });

  it('bumps planned payment and is a no-op for unknown accounts', async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), 'debt-profiles-'));
    setDebtProfilesDataDirForTests(tempDir);

    await upsertDebtProfile(sampleProfile());
    const bumped = await bumpPlannedPayment('acc-1', 5_000);
    expect(bumped?.plannedPaymentCents).toBe(35_000);

    const missing = await bumpPlannedPayment('nope', 1_000);
    expect(missing).toBeNull();
  });

  it('only bumps planned payment for amounts above the stored plan', () => {
    expect(
      plannedPaymentIncreaseFromReallocation(0, 30_000, 30_000),
    ).toBe(0);
    expect(
      plannedPaymentIncreaseFromReallocation(0, 40_000, 30_000),
    ).toBe(10_000);
    expect(
      plannedPaymentIncreaseFromReallocation(20_000, 30_000, 30_000),
    ).toBe(0);
    expect(
      plannedPaymentIncreaseFromReallocation(40_000, 45_000, 30_000),
    ).toBe(5_000);
  });

  it('finds profile by payment category id', async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), 'debt-profiles-'));
    setDebtProfilesDataDirForTests(tempDir);

    await upsertDebtProfile(sampleProfile());
    const found = await findProfileByPaymentCategory('cat-1');
    expect(found?.accountName).toBe('Car Loan');
    expect(await findProfileByPaymentCategory('other')).toBeNull();
  });
});
