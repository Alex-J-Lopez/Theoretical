import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { DebtProfile, DebtProfilesFile } from './types';

/** Optional override for tests (absolute or relative data-dir root). */
let dataDirOverride: string | null = null;

/** Sets the Actual/Theoretical data directory root (used in tests). */
export function setDebtProfilesDataDirForTests(dir: string | null) {
  dataDirOverride = dir;
}

/** Resolves `{dataDir}/theoretical/debt-profiles.json`. */
export function getDebtProfilesPath(dataDir?: string): string {
  const root =
    dataDir ?? dataDirOverride ?? process.env.ACTUAL_DATA_DIR ?? '.data';
  return path.join(root, 'theoretical', 'debt-profiles.json');
}

function emptyFile(): DebtProfilesFile {
  return { version: 1, profiles: {} };
}

/** Loads all debt profiles from disk (empty file if missing). */
export async function loadDebtProfiles(
  dataDir?: string,
): Promise<DebtProfilesFile> {
  const filePath = getDebtProfilesPath(dataDir);
  try {
    const raw = await readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as DebtProfilesFile;
    if (parsed?.version !== 1 || typeof parsed.profiles !== 'object') {
      return emptyFile();
    }
    return parsed;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      return emptyFile();
    }
    throw err;
  }
}

/** Returns one profile by account id, or null. */
export async function getDebtProfile(
  accountId: string,
  dataDir?: string,
): Promise<DebtProfile | null> {
  const file = await loadDebtProfiles(dataDir);
  return file.profiles[accountId] ?? null;
}

/**
 * Writes profiles atomically (temp file + rename).
 */
async function writeDebtProfiles(
  file: DebtProfilesFile,
  dataDir?: string,
): Promise<void> {
  const filePath = getDebtProfilesPath(dataDir);
  await mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  const payload = `${JSON.stringify(file, null, 2)}\n`;
  await writeFile(tempPath, payload, 'utf8');
  await rename(tempPath, filePath);
}

/** Inserts or replaces a debt profile keyed by accountId. */
export async function upsertDebtProfile(
  profile: DebtProfile,
  dataDir?: string,
): Promise<DebtProfile> {
  const file = await loadDebtProfiles(dataDir);
  const next: DebtProfile = {
    ...profile,
    updatedAt: profile.updatedAt || new Date().toISOString(),
  };
  file.profiles[next.accountId] = next;
  await writeDebtProfiles(file, dataDir);
  return next;
}

/**
 * Extra cents a reallocation should add to plannedPaymentCents.
 * Only the portion that raises this month's budgeted amount above the
 * stored plan counts — funding the existing payment returns 0.
 */
export function plannedPaymentIncreaseFromReallocation(
  previousBudgeted: number,
  nextBudgeted: number,
  plannedPaymentCents: number,
): number {
  const alreadyOver = Math.max(0, previousBudgeted - plannedPaymentCents);
  const afterOver = Math.max(0, nextBudgeted - plannedPaymentCents);
  return Math.max(0, afterOver - alreadyOver);
}

/**
 * Increases plannedPaymentCents for a profile by deltaCents.
 * No-op (returns null) when no profile exists for accountId.
 */
export async function bumpPlannedPayment(
  accountId: string,
  deltaCents: number,
  dataDir?: string,
): Promise<DebtProfile | null> {
  if (deltaCents === 0) {
    return getDebtProfile(accountId, dataDir);
  }

  const file = await loadDebtProfiles(dataDir);
  const existing = file.profiles[accountId];
  if (!existing) {
    return null;
  }

  const updated: DebtProfile = {
    ...existing,
    plannedPaymentCents: Math.max(
      0,
      existing.plannedPaymentCents + Math.round(deltaCents),
    ),
    updatedAt: new Date().toISOString(),
  };
  file.profiles[accountId] = updated;
  await writeDebtProfiles(file, dataDir);
  return updated;
}

/**
 * Finds a profile whose paymentCategoryId matches (for reallocation auto-bump).
 */
export async function findProfileByPaymentCategory(
  paymentCategoryId: string,
  dataDir?: string,
): Promise<DebtProfile | null> {
  const file = await loadDebtProfiles(dataDir);
  for (const profile of Object.values(file.profiles)) {
    if (profile.paymentCategoryId === paymentCategoryId) {
      return profile;
    }
  }
  return null;
}
