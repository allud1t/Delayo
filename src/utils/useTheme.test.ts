import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { initializeTheme, resetThemeStoreForTests } from './useTheme';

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

function createDocumentElementMock(): {
  getAttribute: (name: string) => string | null;
  setAttribute: (name: string, value: string) => void;
  style: { colorScheme: string };
  writes: Array<{ attr: string; value: string }>;
} {
  const attrs = new Map<string, string>();
  const writes: Array<{ attr: string; value: string }> = [];

  return {
    getAttribute: (name: string) => attrs.get(name) ?? null,
    setAttribute: (name: string, value: string) => {
      writes.push({ attr: name, value });
      attrs.set(name, value);
    },
    style: { colorScheme: '' },
    writes,
  };
}

describe('theme initialization and anti-flicker guarantees', () => {
  beforeEach(() => {
    resetThemeStoreForTests();
  });

  afterEach(() => {
    resetThemeStoreForTests();
    vi.unstubAllGlobals();
  });

  it('sets data-theme=light synchronously from localStorage even when OS prefers dark', () => {
    const localStorage = createLocalStorageMock();
    localStorage.setItem('theme', '"light"');
    const documentElement = createDocumentElementMock();

    const scriptSource = readFileSync(
      path.resolve(process.cwd(), 'public/theme-init.js'),
      'utf8'
    );

    vm.runInNewContext(scriptSource, {
      localStorage,
      window: {
        matchMedia: () => ({ matches: true }),
      },
      document: { documentElement },
    });

    expect(documentElement.getAttribute('data-theme')).toBe('light');
    expect(documentElement.style.colorScheme).toBe('light');
  });

  it('keeps cached light theme without ever writing dark during initializeTheme', async () => {
    const localStorage = createLocalStorageMock();
    localStorage.setItem('theme', '"light"');
    const documentElement = createDocumentElementMock();
    documentElement.setAttribute('data-theme', 'light');
    documentElement.writes.length = 0;

    vi.stubGlobal('localStorage', localStorage);
    vi.stubGlobal('document', { documentElement });
    vi.stubGlobal('window', {
      matchMedia: vi.fn().mockReturnValue({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    });
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          get: vi.fn(async () => ({ theme: 'light' })),
        },
        onChanged: {
          addListener: vi.fn(),
          removeListener: vi.fn(),
        },
      },
    });

    await expect(initializeTheme()).resolves.toBe('light');
    expect(documentElement.getAttribute('data-theme')).toBe('light');
    expect(
      documentElement.writes.some((entry) => entry.value === 'dark')
    ).toBe(false);
  });
});
