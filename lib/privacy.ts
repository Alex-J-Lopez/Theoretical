/**
 * Client-safe privacy (redaction) settings for money values.
 *
 * Three independent toggles let the user hide balances, spent, and/or
 * budgeted amounts app-wide. "Hide all" is derived (all three on) and is
 * not stored separately, so the state can never be inconsistent.
 */

/** The three independently toggleable money fields. */
export type PrivacyField = 'balance' | 'spent' | 'budgeted';

/** Stored privacy settings (persisted to localStorage). */
export type PrivacySettings = Record<PrivacyField, boolean>;

/** localStorage key for persisted privacy settings. */
export const PRIVACY_STORAGE_KEY = 'theoretical.privacy';

/** Default settings — everything visible. */
export const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
  balance: false,
  spent: false,
  budgeted: false,
};

/**
 * Returns true when the given money field should be redacted under the
 * provided settings.
 */
export function isFieldHidden(
  settings: PrivacySettings,
  field: PrivacyField,
): boolean {
  return settings[field];
}

/**
 * Returns true when every money field is hidden (the "Hide all" state).
 */
export function isAllHidden(settings: PrivacySettings): boolean {
  return settings.balance && settings.spent && settings.budgeted;
}

/**
 * Loads privacy settings from localStorage. Returns the defaults when
 * storage is unavailable, empty, or malformed. Safe to call only on the
 * client (guard with a mount check before calling).
 */
export function loadPrivacySettings(): PrivacySettings {
  try {
    const raw = window.localStorage.getItem(PRIVACY_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PRIVACY_SETTINGS };

    const parsed = JSON.parse(raw) as Partial<Record<PrivacyField, unknown>>;
    return {
      balance: parsed.balance === true,
      spent: parsed.spent === true,
      budgeted: parsed.budgeted === true,
    };
  } catch {
    return { ...DEFAULT_PRIVACY_SETTINGS };
  }
}

/**
 * Persists privacy settings to localStorage. No-ops when storage is
 * unavailable (e.g., private browsing edge cases).
 */
export function savePrivacySettings(settings: PrivacySettings): void {
  try {
    window.localStorage.setItem(PRIVACY_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage unavailable — settings stay in memory for this session.
  }
}
