import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getDelaySettings,
  getHistorySettings,
  getInitialThemePreference,
  getOnboardingCompleted,
  getThemePreference,
  normalizeHistorySettings,
  normalizeLanguageCode,
  setSavedLanguage,
  setThemePreference,
} from './extensionStorage';

function createLocalStorageMock(): Storage {
  let store = new Map<string, string>();

  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store = new Map<string, string>();
    },
    key: (index: number) => [...store.keys()][index] ?? null,
    get length() {
      return store.size;
    },
  };
}

describe('extensionStorage', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createLocalStorageMock());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('normalizes supported language codes', () => {
    expect(normalizeLanguageCode('pt-BR')).toBe('pt');
    expect(normalizeLanguageCode('es-MX')).toBe('es');
    expect(normalizeLanguageCode('de-DE')).toBeNull();
  });

  it('normalizes partial delay settings with defaults', async () => {
    localStorage.setItem('delaySettings', JSON.stringify({ laterToday: 5 }));

    await expect(getDelaySettings()).resolves.toEqual(
      expect.objectContaining({
        laterToday: 5,
        nextWeekSameDay: false,
        nextMonthSameDay: true,
      })
    );
  });

  it('writes saved language through the storage adapter', async () => {
    await setSavedLanguage('es');

    expect(localStorage.getItem('savedLanguage')).toBe('"es"');
  });

  it('reads onboarding completion through the shared adapter', async () => {
    localStorage.setItem('onboardingCompleted', 'true');

    await expect(getOnboardingCompleted()).resolves.toBe(true);
  });

  it('normalizes legacy history settings with muteOnWake enabled by default', async () => {
    localStorage.setItem(
      'historySettings',
      JSON.stringify({ retention: 'one-year', pauseMediaOnWake: true })
    );

    await expect(getHistorySettings()).resolves.toEqual({
      retention: 'one-year',
      pauseMediaOnWake: true,
      muteOnWake: true,
    });
    expect(normalizeHistorySettings({ muteOnWake: false })).toEqual({
      retention: 'two-years',
      pauseMediaOnWake: false,
      muteOnWake: false,
    });
  });

  it('caches explicit theme preferences to localStorage for flicker-free startup', async () => {
    const chromeData = new Map<string, unknown>([['theme', 'light']]);
    vi.stubGlobal('window', {
      matchMedia: vi.fn().mockReturnValue({ matches: true }),
    });
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          get: vi.fn(async (key: string) => ({ [key]: chromeData.get(key) })),
          set: vi.fn(async (entries: Record<string, unknown>) => {
            for (const [k, v] of Object.entries(entries)) {
              chromeData.set(k, v);
            }
          }),
        },
      },
    });

    await expect(getThemePreference()).resolves.toBe('light');
    expect(localStorage.getItem('theme')).toBe('"light"');
    expect(getInitialThemePreference()).toBe('light');

    await setThemePreference('dark');
    expect(localStorage.getItem('theme')).toBe('"dark"');
    expect(chromeData.get('theme')).toBe('dark');

    chromeData.delete('theme');
    await expect(getThemePreference()).resolves.toBeNull();
    expect(localStorage.getItem('theme')).toBeNull();
  });
});
