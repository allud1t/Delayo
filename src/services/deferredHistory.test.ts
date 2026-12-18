import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it } from 'vitest';
import { DeferredHistoryRecord, DeferredHistoryExport } from '@types';
import {
  createDeferredHistoryRepository,
  MAX_HISTORY_IMPORT_BYTES,
  HISTORY_STORAGE_LIMIT_BYTES,
  HistoryStorageLimitError,
  isHistoryRecordExpired,
} from './deferredHistory';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-17T12:00:00.000Z');
let databaseId = 0;
const openedFactories: IDBFactory[] = [];

function createRepository() {
  const factory = new IDBFactory();
  openedFactories.push(factory);
  databaseId += 1;
  return createDeferredHistoryRepository(factory, `test-history-${databaseId}`);
}

function makeRecord(
  id: string,
  overrides: Partial<DeferredHistoryRecord> = {}
): DeferredHistoryRecord {
  return {
    id,
    batchId: 'batch-a',
    url: `https://example.com/${id}`,
    title: `Title ${id}`,
    favicon: 'https://example.com/favicon.ico',
    createdAt: NOW - 3 * DAY,
    wakeTime: NOW - 2 * DAY,
    wokeAt: NOW - DAY,
    status: 'awakened',
    isFavorite: false,
    ...overrides,
  };
}

afterEach(() => {
  openedFactories.length = 0;
});

describe('deferred history repository', () => {
  it('stores occurrences and returns the newest first without collapsing repeated URLs', async () => {
    const repository = createRepository();
    const older = makeRecord('occurrence-1', { url: 'https://example.com/same' });
    const newer = makeRecord('occurrence-2', {
      url: 'https://example.com/same',
      wokeAt: NOW,
    });

    await repository.put(older);
    await repository.put(newer);

    expect((await repository.list()).map((record) => record.id)).toEqual([
      'occurrence-2',
      'occurrence-1',
    ]);
  });

  it('expires only completed, non-favorite history according to last open time', async () => {
    const repository = createRepository();
    const expired = makeRecord('expired', { wokeAt: NOW - 366 * DAY });
    const recentlyReopened = makeRecord('reopened', {
      wokeAt: NOW - 800 * DAY,
      lastOpenedAt: NOW - 10 * DAY,
    });
    const withinTwoYears = makeRecord('within-two-years', { wokeAt: NOW - 366 * DAY });
    const beyondTwoYears = makeRecord('beyond-two-years', { wokeAt: NOW - 731 * DAY });
    const favorite = makeRecord('favorite', {
      wokeAt: NOW - 1_000 * DAY,
      isFavorite: true,
    });
    const opening = makeRecord('opening', {
      wokeAt: NOW - 1_000 * DAY,
      status: 'opening',
    });

    expect(isHistoryRecordExpired(expired, 'one-year', NOW)).toBe(true);
    expect(isHistoryRecordExpired(recentlyReopened, 'one-year', NOW)).toBe(false);
    expect(isHistoryRecordExpired(withinTwoYears, 'two-years', NOW)).toBe(false);
    expect(isHistoryRecordExpired(beyondTwoYears, 'two-years', NOW)).toBe(true);
    expect(isHistoryRecordExpired(favorite, 'one-year', NOW)).toBe(false);
    expect(isHistoryRecordExpired(opening, 'one-year', NOW)).toBe(false);

    await Promise.all([repository.put(expired), repository.put(recentlyReopened), repository.put(favorite), repository.put(opening)]);
    expect(await repository.cleanupExpired('one-year', NOW)).toBe(1);
    expect((await repository.list()).map((record) => record.id).sort()).toEqual([
      'favorite',
      'opening',
      'reopened',
    ]);
    expect(await repository.cleanupExpired('until-cleared', NOW)).toBe(0);
  });

  it('clears completed records but preserves in-progress records', async () => {
    const repository = createRepository();
    await repository.put(makeRecord('done'));
    await repository.put(makeRecord('opening', { status: 'opening' }));

    expect(await repository.clearCompleted()).toBe(1);
    expect((await repository.list()).map((record) => record.id)).toEqual(['opening']);
  });

  it('exports favorites and safely imports only valid HTTP(S) favorite records once', async () => {
    const repository = createRepository();
    const firstRepository = createRepository();
    const favorite = makeRecord('favorite', {
      isFavorite: true,
      wakingTabId: 999,
    });
    const invalidUrl = makeRecord('invalid-url', {
      url: 'javascript:alert(1)',
      isFavorite: true,
    });
    const externalFavicon = makeRecord('external-favicon', {
      url: 'https://example.net/article',
      favicon: 'https://tracker.invalid/pixel.png',
      isFavorite: true,
    });
    const embeddedFavicon = makeRecord('embedded-favicon', {
      favicon: 'data:image/png;base64,aGVsbG8=',
      isFavorite: true,
    });
    const validBackup: DeferredHistoryExport = {
      schemaVersion: 1,
      exportedAt: NOW,
      favorites: [favorite, invalidUrl, externalFavicon, embeddedFavicon],
    };

    await firstRepository.put(favorite);
    expect((await firstRepository.exportFavorites()).favorites).toHaveLength(1);
    expect(await repository.importFavorites(validBackup, NOW)).toBe(3);
    expect(await repository.importFavorites(validBackup, NOW)).toBe(0);

    const imported = await repository.get('favorite');
    expect(imported?.isFavorite).toBe(true);
    expect(imported?.wakingTabId).toBeUndefined();
    expect(imported?.url).toBe('https://example.com/favorite');
    expect((await repository.get('external-favicon'))?.favicon).toBeUndefined();
    expect((await repository.get('embedded-favicon'))?.favicon).toBe(
      'data:image/png;base64,aGVsbG8='
    );
    expect(await repository.get('invalid-url')).toBeUndefined();
  });

  it('rejects unsupported backup formats and pauses writes at the history size limit', async () => {
    const repository = createRepository();
    await expect(repository.importFavorites({ schemaVersion: 2, favorites: [] })).rejects.toThrow(
      'unsupported backup format'
    );
    await expect(
      repository.importFavorites({
        schemaVersion: 1,
        favorites: [],
        padding: 'x'.repeat(MAX_HISTORY_IMPORT_BYTES),
      })
    ).rejects.toThrow('backup is too large');
    await expect(repository.put(makeRecord('oversized', { title: 'x'.repeat(HISTORY_STORAGE_LIMIT_BYTES + 1) }))).rejects.toBeInstanceOf(
      HistoryStorageLimitError
    );
    expect(await repository.list()).toEqual([]);
  });

  it('reports bounded history usage for the options page', async () => {
    const repository = createRepository();
    await repository.put(makeRecord('measured'));
    const estimate = await repository.estimateStorage();

    expect(estimate.usage).toBeGreaterThan(0);
    expect(estimate.quota).toBe(HISTORY_STORAGE_LIMIT_BYTES);
  });
});
