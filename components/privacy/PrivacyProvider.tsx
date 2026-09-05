'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

import {
  DEFAULT_PRIVACY_SETTINGS,
  isAllHidden,
  isFieldHidden,
  loadPrivacySettings,
  savePrivacySettings,
  type PrivacyField,
  type PrivacySettings,
} from '@/lib/privacy';

type PrivacyContextValue = {
  /** Current settings (defaults until localStorage is read after mount). */
  settings: PrivacySettings;
  /** True once settings have been read from localStorage. */
  loaded: boolean;
  /** True when every money field is hidden. */
  allHidden: boolean;
  /** True when at least one money field is hidden. */
  anyHidden: boolean;
  /** Whether a single money field should be redacted. */
  isHidden: (field: PrivacyField) => boolean;
  /** Toggles one field and persists the result. */
  setField: (field: PrivacyField, value: boolean) => void;
  /** Sets all three fields at once (used by the "Hide all" row). */
  setAll: (value: boolean) => void;
};

const PrivacyContext = createContext<PrivacyContextValue | null>(null);

/** Snapshot shape shared between the store and the provider. */
type PrivacyState = {
  settings: PrivacySettings;
  loaded: boolean;
};

/** Stable server snapshot — everything visible until the client loads. */
const SERVER_STATE: PrivacyState = {
  settings: DEFAULT_PRIVACY_SETTINGS,
  loaded: false,
};

/** Module-level store so every component shares one settings object. */
let state: PrivacyState = SERVER_STATE;
const listeners = new Set<() => void>();

/** Subscribes a listener to privacy state changes. */
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Returns the current privacy state snapshot. */
function getSnapshot(): PrivacyState {
  return state;
}

/** Returns the server-side snapshot (used during SSR/hydration). */
function getServerSnapshot(): PrivacyState {
  return SERVER_STATE;
}

/** Publishes a new state snapshot to all subscribers. */
function commitState(next: PrivacyState): void {
  state = next;
  for (const listener of listeners) {
    listener();
  }
}

/**
 * App-wide provider for privacy (redaction) settings. Mounted in the root
 * layout so every tab shares one setting. Settings load from localStorage
 * after mount (SSR-safe) via useSyncExternalStore.
 */
export function PrivacyProvider({ children }: { children: ReactNode }) {
  const { settings, loaded } = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  // Read persisted settings once after mount.
  useEffect(() => {
    if (!state.loaded) {
      commitState({ settings: loadPrivacySettings(), loaded: true });
    }
  }, []);

  const setField = useCallback((field: PrivacyField, value: boolean) => {
    const next = { ...state.settings, [field]: value };
    savePrivacySettings(next);
    commitState({ settings: next, loaded: true });
  }, []);

  const setAll = useCallback((value: boolean) => {
    const next: PrivacySettings = {
      balance: value,
      spent: value,
      budgeted: value,
    };
    savePrivacySettings(next);
    commitState({ settings: next, loaded: true });
  }, []);

  const value = useMemo<PrivacyContextValue>(
    () => ({
      settings,
      loaded,
      allHidden: isAllHidden(settings),
      anyHidden: settings.balance || settings.spent || settings.budgeted,
      isHidden: field => isFieldHidden(settings, field),
      setField,
      setAll,
    }),
    [settings, loaded, setField, setAll],
  );

  return (
    <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>
  );
}

/**
 * Accesses the app-wide privacy settings. Must be used inside
 * `PrivacyProvider`.
 */
export function usePrivacy(): PrivacyContextValue {
  const ctx = useContext(PrivacyContext);
  if (!ctx) {
    throw new Error('usePrivacy must be used within a PrivacyProvider');
  }
  return ctx;
}
