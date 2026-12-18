import { useEffect, useSyncExternalStore } from 'react';
import { ThemePreference } from '@types';

import {
  getInitialThemePreference,
  getSystemThemePreference,
  getThemePreference,
  hasStoredThemePreference,
  setThemePreference,
  subscribeToStorageKey,
  syncThemeCache,
} from './extensionStorage';

function applyTheme(theme: ThemePreference): void {
  if (typeof document === 'undefined') {
    return;
  }

  if (document.documentElement.getAttribute('data-theme') !== theme) {
    document.documentElement.setAttribute('data-theme', theme);
  }

  if (document.documentElement.style.colorScheme !== theme) {
    document.documentElement.style.colorScheme = theme;
  }
}

function normalizeStoredTheme(value: unknown): ThemePreference | null {
  return value === 'light' || value === 'dark' ? value : null;
}

const listeners = new Set<() => void>();

let hasInitializedState = false;
let currentTheme: ThemePreference = 'light';
let usesSystemTheme = true;
let stateEpoch = 0;
let listenersAttached = false;
let hydratePromise: Promise<ThemePreference> | null = null;
let cleanupStorageListener: (() => void) | null = null;
let cleanupMediaListener: (() => void) | null = null;

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

function ensureStoreState(): void {
  if (hasInitializedState) {
    return;
  }

  currentTheme = getInitialThemePreference();
  usesSystemTheme = !hasStoredThemePreference();
  hasInitializedState = true;
  applyTheme(currentTheme);
}

function setStoreTheme(
  nextTheme: ThemePreference,
  nextUsesSystemTheme: boolean
): void {
  ensureStoreState();
  stateEpoch += 1;
  usesSystemTheme = nextUsesSystemTheme;

  if (currentTheme !== nextTheme) {
    currentTheme = nextTheme;
    applyTheme(nextTheme);
    notifyListeners();
    return;
  }

  applyTheme(nextTheme);
}

function ensureExternalListeners(): void {
  if (listenersAttached || typeof window === 'undefined') {
    return;
  }

  listenersAttached = true;

  cleanupStorageListener = subscribeToStorageKey('theme', (value) => {
    const storedTheme = normalizeStoredTheme(value);
    syncThemeCache(storedTheme);
    const nextTheme = storedTheme ?? getSystemThemePreference();
    setStoreTheme(nextTheme, storedTheme === null);
  });

  if (typeof window.matchMedia === 'function') {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = (event: MediaQueryListEvent): void => {
      if (!usesSystemTheme) {
        return;
      }

      const nextTheme: ThemePreference = event.matches ? 'dark' : 'light';
      setStoreTheme(nextTheme, true);
    };

    mediaQuery.addEventListener('change', handleMediaChange);
    cleanupMediaListener = () =>
      mediaQuery.removeEventListener('change', handleMediaChange);
  }
}

export async function initializeTheme(): Promise<ThemePreference> {
  ensureStoreState();
  ensureExternalListeners();

  if (!hydratePromise) {
    const startEpoch = stateEpoch;
    hydratePromise = getThemePreference()
      .then((savedTheme) => {
        if (stateEpoch === startEpoch) {
          const nextTheme = savedTheme ?? getSystemThemePreference();
          setStoreTheme(nextTheme, !savedTheme);
        }

        return currentTheme;
      })
      .catch(() => currentTheme);
  }

  return hydratePromise;
}

export function resetThemeStoreForTests(): void {
  cleanupStorageListener?.();
  cleanupStorageListener = null;
  cleanupMediaListener?.();
  cleanupMediaListener = null;
  listenersAttached = false;
  hasInitializedState = false;
  usesSystemTheme = true;
  stateEpoch += 1;
  hydratePromise = null;
}

function subscribeTheme(listener: () => void): () => void {
  ensureStoreState();
  ensureExternalListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getThemeSnapshot(): ThemePreference {
  ensureStoreState();
  return currentTheme;
}

const useTheme = (): {
  theme: ThemePreference;
  toggleTheme: () => void;
} => {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeSnapshot
  );

  useEffect(() => {
    void initializeTheme();
  }, []);

  const toggleTheme = (): void => {
    const nextTheme = currentTheme === 'light' ? 'dark' : 'light';
    setStoreTheme(nextTheme, false);
    void setThemePreference(nextTheme);
  };

  return { theme, toggleTheme };
};

export default useTheme;
