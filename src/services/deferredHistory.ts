import {
  DeferredHistoryExport,
  DeferredHistoryRecord,
  HistoryRetention,
} from '@types';

export const HISTORY_DATABASE_NAME = 'delayo-history';
export const HISTORY_DATABASE_VERSION = 1;
export const HISTORY_STORE_NAME = 'records';
export const HISTORY_STORAGE_LIMIT_BYTES = 8 * 1024 * 1024;
export const HISTORY_STORAGE_WARNING_THRESHOLD = 0.8;
export const MAX_HISTORY_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_HISTORY_IMPORT_RECORDS = 20_000;

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const MAX_ID_LENGTH = 128;
const MAX_URL_LENGTH = 8_192;
const MAX_TITLE_LENGTH = 512;
const MAX_FAVICON_LENGTH = 32_768;

export interface HistoryStorageEstimate {
  usage: number;
  quota: number;
}

export interface DeferredHistoryRepository {
  get(id: string): Promise<DeferredHistoryRecord | undefined>;
  list(): Promise<DeferredHistoryRecord[]>;
  put(record: DeferredHistoryRecord): Promise<void>;
  delete(id: string): Promise<void>;
  deleteMany(ids: string[]): Promise<void>;
  clearCompleted(): Promise<number>;
  cleanupExpired(retention: HistoryRetention, now?: number): Promise<number>;
  exportFavorites(): Promise<DeferredHistoryExport>;
  importFavorites(value: unknown, now?: number): Promise<number>;
  estimateStorage(): Promise<HistoryStorageEstimate>;
}

export class HistoryStorageLimitError extends Error {
  constructor() {
    super('History storage limit reached');
    this.name = 'HistoryStorageLimitError';
  }
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function transactionResult(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('IndexedDB transaction failed'));
  });
}

function isFiniteTimestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isWebUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_URL_LENGTH) {
    return false;
  }

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isSafeFavicon(value: unknown): value is string | undefined {
  if (value === undefined || value === '') {
    return true;
  }

  if (typeof value !== 'string' || value.length > MAX_FAVICON_LENGTH) {
    return false;
  }

  if (/^data:image\/(?:png|gif|jpeg|webp|x-icon|vnd\.microsoft\.icon);base64,/i.test(value)) {
    return true;
  }

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function getSafeImportedFavicon(value: string | undefined, pageUrl: string): string | undefined {
  if (!value || !isSafeFavicon(value)) return undefined;
  if (value.startsWith('data:image/')) return value;

  try {
    return new URL(value).origin === new URL(pageUrl).origin ? value : undefined;
  } catch {
    return undefined;
  }
}

function isValidImportedRecord(value: unknown): value is DeferredHistoryRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }

  const record = value as Partial<DeferredHistoryRecord>;
  const recurrence = record.recurrencePattern;
  const validRecurrence =
    recurrence === undefined ||
    (typeof recurrence === 'object' &&
      recurrence !== null &&
      ['daily', 'weekdays', 'weekly', 'monthly', 'custom'].includes(recurrence.type) &&
      typeof recurrence.time === 'string' &&
      recurrence.time.length <= 16 &&
      (recurrence.daysOfWeek === undefined ||
        (Array.isArray(recurrence.daysOfWeek) &&
          recurrence.daysOfWeek.every(
            (day) => Number.isInteger(day) && day >= 0 && day <= 6
          ))));

  return (
    typeof record.id === 'string' &&
    record.id.length > 0 &&
    record.id.length <= MAX_ID_LENGTH &&
    typeof record.batchId === 'string' &&
    record.batchId.length > 0 &&
    record.batchId.length <= MAX_ID_LENGTH &&
    isWebUrl(record.url) &&
    (record.title === undefined ||
      (typeof record.title === 'string' && record.title.length <= MAX_TITLE_LENGTH)) &&
    isSafeFavicon(record.favicon) &&
    isFiniteTimestamp(record.createdAt) &&
    isFiniteTimestamp(record.wakeTime) &&
    isFiniteTimestamp(record.wokeAt) &&
    (record.lastOpenedAt === undefined || isFiniteTimestamp(record.lastOpenedAt)) &&
    record.status === 'awakened' &&
    record.isFavorite === true &&
    (record.isRecurring === undefined || typeof record.isRecurring === 'boolean')
  ) && validRecurrence;
}

function recordSize(record: DeferredHistoryRecord): number {
  return new TextEncoder().encode(JSON.stringify(record)).byteLength;
}

function sortHistory(records: DeferredHistoryRecord[]): DeferredHistoryRecord[] {
  return records.sort(
    (left, right) =>
      (right.lastOpenedAt ?? right.wokeAt) - (left.lastOpenedAt ?? left.wokeAt)
  );
}

export function getHistoryExpiryTimestamp(record: DeferredHistoryRecord): number {
  return record.lastOpenedAt ?? record.wokeAt;
}

export function isHistoryRecordExpired(
  record: DeferredHistoryRecord,
  retention: HistoryRetention,
  now = Date.now()
): boolean {
  if (retention === 'until-cleared' || record.status !== 'awakened' || record.isFavorite) {
    return false;
  }

  const retentionDays = retention === 'one-year' ? 365 : 730;
  return getHistoryExpiryTimestamp(record) < now - retentionDays * DAY_IN_MS;
}

export function createDeferredHistoryRepository(
  factory?: IDBFactory,
  databaseName = HISTORY_DATABASE_NAME
): DeferredHistoryRepository {
  let databasePromise: Promise<IDBDatabase> | undefined;

  function openDatabase(): Promise<IDBDatabase> {
    if (databasePromise) {
      return databasePromise;
    }

    databasePromise = new Promise((resolve, reject) => {
      const databaseFactory = factory ?? globalThis.indexedDB;
      if (!databaseFactory) {
        reject(new Error('IndexedDB is unavailable'));
        return;
      }

      const request = databaseFactory.open(databaseName, HISTORY_DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(HISTORY_STORE_NAME)) {
          const store = database.createObjectStore(HISTORY_STORE_NAME, { keyPath: 'id' });
          store.createIndex('wokeAt', 'wokeAt');
          store.createIndex('batchId', 'batchId');
          store.createIndex('isFavorite', 'isFavorite');
        }
      };
      request.onsuccess = () => {
        const database = request.result;
        database.onversionchange = () => {
          database.close();
          databasePromise = undefined;
        };
        resolve(database);
      };
      request.onerror = () => {
        databasePromise = undefined;
        reject(request.error ?? new Error('Unable to open history database'));
      };
      request.onblocked = () => {
        databasePromise = undefined;
        reject(new Error('History database upgrade is blocked by another tab'));
      };
    });

    return databasePromise;
  }

  async function list(): Promise<DeferredHistoryRecord[]> {
    const database = await openDatabase();
    const transaction = database.transaction(HISTORY_STORE_NAME, 'readonly');
    const done = transactionResult(transaction);
    const records = await requestResult(transaction.objectStore(HISTORY_STORE_NAME).getAll());
    await done;
    return sortHistory(records as DeferredHistoryRecord[]);
  }

  async function get(id: string): Promise<DeferredHistoryRecord | undefined> {
    const database = await openDatabase();
    const transaction = database.transaction(HISTORY_STORE_NAME, 'readonly');
    const done = transactionResult(transaction);
    const record = await requestResult(transaction.objectStore(HISTORY_STORE_NAME).get(id));
    await done;
    return record as DeferredHistoryRecord | undefined;
  }

  async function put(record: DeferredHistoryRecord): Promise<void> {
    const database = await openDatabase();
    const transaction = database.transaction(HISTORY_STORE_NAME, 'readwrite');
    const done = transactionResult(transaction);
    const store = transaction.objectStore(HISTORY_STORE_NAME);
    const current = (await requestResult(store.getAll())) as DeferredHistoryRecord[];
    const usage = current.reduce((total, entry) => total + recordSize(entry), 0);
    const previous = current.find((entry) => entry.id === record.id);
    const nextUsage = usage - (previous ? recordSize(previous) : 0) + recordSize(record);

    if (nextUsage > HISTORY_STORAGE_LIMIT_BYTES) {
      transaction.abort();
      await done.catch(() => undefined);
      throw new HistoryStorageLimitError();
    }

    store.put(record);
    await done;
  }

  async function deleteMany(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    const database = await openDatabase();
    const transaction = database.transaction(HISTORY_STORE_NAME, 'readwrite');
    const done = transactionResult(transaction);
    const store = transaction.objectStore(HISTORY_STORE_NAME);
    for (const id of ids) store.delete(id);
    await done;
  }

  async function deleteRecord(id: string): Promise<void> {
    await deleteMany([id]);
  }

  async function clearCompleted(): Promise<number> {
    const records = await list();
    const ids = records.filter((record) => record.status === 'awakened').map((record) => record.id);
    await deleteMany(ids);
    return ids.length;
  }

  async function cleanupExpired(retention: HistoryRetention, now = Date.now()): Promise<number> {
    if (retention === 'until-cleared') return 0;
    const database = await openDatabase();
    const transaction = database.transaction(HISTORY_STORE_NAME, 'readwrite');
    const done = transactionResult(transaction);
    const store = transaction.objectStore(HISTORY_STORE_NAME);
    const records = (await requestResult(store.getAll())) as DeferredHistoryRecord[];
    const ids = records
      .filter((record) => isHistoryRecordExpired(record, retention, now))
      .map((record) => record.id);
    for (const id of ids) store.delete(id);
    await done;
    return ids.length;
  }

  async function exportFavorites(): Promise<DeferredHistoryExport> {
    const records = await list();
    return {
      schemaVersion: 1,
      exportedAt: Date.now(),
      favorites: records
        .filter((record) => record.status === 'awakened' && record.isFavorite)
        .map((record) => ({
          id: record.id,
          batchId: record.batchId,
          url: record.url,
          title: record.title,
          favicon: record.favicon,
          createdAt: record.createdAt,
          wakeTime: record.wakeTime,
          wokeAt: record.wokeAt,
          lastOpenedAt: record.lastOpenedAt,
          status: 'awakened' as const,
          isFavorite: true,
          isRecurring: record.isRecurring,
          recurrencePattern: record.recurrencePattern,
        })),
    };
  }

  async function importFavorites(value: unknown, now = Date.now()): Promise<number> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('The selected file is not a Delayo favorites backup.');
    }
    const backup = value as Partial<DeferredHistoryExport>;
    if (
      backup.schemaVersion !== 1 ||
      !Array.isArray(backup.favorites) ||
      backup.favorites.length > MAX_HISTORY_IMPORT_RECORDS
    ) {
      throw new Error('The selected file has an unsupported backup format.');
    }
    let serializedBytes: number;
    try {
      serializedBytes = new TextEncoder().encode(JSON.stringify(backup)).byteLength;
    } catch {
      throw new Error('The selected backup could not be read.');
    }
    if (serializedBytes > MAX_HISTORY_IMPORT_BYTES) {
      throw new Error('The selected backup is too large.');
    }

    const safeRecords = backup.favorites.filter(isValidImportedRecord);
    const database = await openDatabase();
    const transaction = database.transaction(HISTORY_STORE_NAME, 'readwrite');
    const done = transactionResult(transaction);
    const store = transaction.objectStore(HISTORY_STORE_NAME);
    const currentRecords = (await requestResult(store.getAll())) as DeferredHistoryRecord[];
    const existingIds = new Set(currentRecords.map((record) => record.id));
    const toImport = safeRecords.filter((record) => !existingIds.has(record.id)).map(
      (record): DeferredHistoryRecord => ({
        id: record.id,
        batchId: record.batchId,
        url: record.url,
        title: record.title,
        favicon: getSafeImportedFavicon(record.favicon, record.url),
        createdAt: record.createdAt,
        wakeTime: record.wakeTime,
        wokeAt: record.wokeAt,
        lastOpenedAt: record.lastOpenedAt ?? now,
        status: 'awakened',
        isFavorite: true,
        isRecurring: record.isRecurring,
        recurrencePattern: record.recurrencePattern,
      })
    );
    const nextUsage =
      currentRecords.reduce((total, record) => total + recordSize(record), 0) +
      toImport.reduce((total, record) => total + recordSize(record), 0);
    if (nextUsage > HISTORY_STORAGE_LIMIT_BYTES) {
      transaction.abort();
      await done.catch(() => undefined);
      throw new HistoryStorageLimitError();
    }

    for (const record of toImport) store.put(record);
    await done;
    return toImport.length;
  }

  async function estimateStorage(): Promise<HistoryStorageEstimate> {
    const records = await list();
    return {
      usage: records.reduce((total, record) => total + recordSize(record), 0),
      quota: HISTORY_STORAGE_LIMIT_BYTES,
    };
  }

  return {
    get,
    list,
    put,
    delete: deleteRecord,
    deleteMany,
    clearCompleted,
    cleanupExpired,
    exportFavorites,
    importFavorites,
    estimateStorage,
  };
}
