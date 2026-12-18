import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DelayedTab, DeferredHistoryRecord } from '@types';
import { createDeferredHistoryRepository, DeferredHistoryRepository, HistoryStorageLimitError } from '../services/deferredHistory';
import { createDelayedTabsController } from './delayedTabsController';

const NOW = Date.parse('2026-12-17T12:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;
let databaseNumber = 0;

function makeRecord(id: string, overrides: Partial<DeferredHistoryRecord> = {}): DeferredHistoryRecord {
  return {
    id,
    batchId: 'saved-batch',
    url: `https://example.com/${id}`,
    title: `Title ${id}`,
    createdAt: NOW - 5_000,
    wakeTime: NOW - 4_000,
    wokeAt: NOW - 3_000,
    status: 'awakened',
    isFavorite: false,
    ...overrides,
  };
}

function createMemoryChrome(
  initialTabs: DelayedTab[] = [],
  initialBrowserTabs: chrome.tabs.Tab[] = [],
  siteAccessGranted = false
) {
  let delayedTabs = [...initialTabs];
  const stored: Record<string, unknown> = {
    historySettings: { retention: 'two-years', pauseMediaOnWake: false },
  };
  const alarmMap = new Map<string, chrome.alarms.Alarm>();
  const tabMap = new Map<number, chrome.tabs.Tab>();
  let nextTabId = 1;
  const callOrder: string[] = [];
  const groupedTabIds: number[][] = [];
  const groupUpdates: Array<{ title?: string; color?: string }> = [];
  for (const tab of initialBrowserTabs) {
    if (tab.id !== undefined) {
      tabMap.set(tab.id, tab);
      nextTabId = Math.max(nextTabId, tab.id + 1);
    }
  }

  const tabsCreate = vi.fn(async (createProperties: chrome.tabs.CreateProperties) => {
    const id = nextTabId++;
    const tab = { id, url: createProperties.url, mutedInfo: { muted: false } } as chrome.tabs.Tab;
    tabMap.set(id, tab);
    callOrder.push(`create:${createProperties.url}`);
    return tab;
  });
  const tabsUpdate = vi.fn(async (tabId: number, updateProperties: chrome.tabs.UpdateProperties) => {
    const tab = tabMap.get(tabId);
    if (!tab) throw new Error('No tab with this ID');
    if (updateProperties.muted !== undefined) {
      tab.mutedInfo = { muted: updateProperties.muted } as chrome.tabs.MutedInfo;
      callOrder.push(`mute:${tabId}:${updateProperties.muted}`);
    }
    if (updateProperties.url !== undefined) {
      tab.url = updateProperties.url;
      callOrder.push(`navigate:${tabId}:${updateProperties.url}`);
    }
    return tab;
  });
  const tabsGroup = vi.fn(async (options: chrome.tabs.GroupOptions) => {
    groupedTabIds.push(
      Array.isArray(options.tabIds)
        ? options.tabIds
        : options.tabIds === undefined
          ? []
          : [options.tabIds]
    );
    return 7;
  });

  const chromeApi = {
    storage: {
      local: {
        get: vi.fn(async (keys?: string | string[]) => {
          const requested = Array.isArray(keys) ? keys : keys ? [keys] : [];
          const result: Record<string, unknown> = { delayedTabs };
          for (const key of requested) {
            if (key === 'delayedTabs') result.delayedTabs = delayedTabs;
            else if (stored[key] !== undefined) result[key] = stored[key];
          }
          return result;
        }),
        set: vi.fn(async (values: Record<string, unknown>) => {
          Object.assign(stored, values);
          if (Array.isArray(values.delayedTabs)) delayedTabs = values.delayedTabs as DelayedTab[];
        }),
      },
    },
    alarms: {
      create: vi.fn(async (name: string, info: chrome.alarms.AlarmCreateInfo) => {
        alarmMap.set(name, { name, scheduledTime: info.when ?? NOW } as chrome.alarms.Alarm);
      }),
      clear: vi.fn(async (name: string) => alarmMap.delete(name)),
      getAll: vi.fn(async () => [...alarmMap.values()]),
    },
    tabs: {
      create: tabsCreate,
      update: tabsUpdate,
      get: vi.fn(async (tabId: number) => {
        const tab = tabMap.get(tabId);
        if (!tab) throw new Error('No tab with this ID');
        return tab;
      }),
      remove: vi.fn(async () => undefined),
      group: tabsGroup,
    },
    tabGroups: {
      update: vi.fn(async (_groupId: number, properties: chrome.tabGroups.UpdateProperties) => {
        groupUpdates.push(properties);
        return { id: 7, title: properties.title } as chrome.tabGroups.TabGroup;
      }),
    },
    permissions: {
      contains: vi.fn(async () => siteAccessGranted),
    },
    scripting: {
      executeScript: vi.fn(async () => {
        callOrder.push('execute-script');
        return [];
      }),
    },
    notifications: { create: vi.fn(async () => 'notice') },
    contextMenus: { removeAll: vi.fn(async () => undefined), create: vi.fn(async () => undefined) },
    runtime: { getURL: (path: string) => `chrome-extension://test/${path}` },
  } as unknown as typeof chrome;

  return {
    chromeApi,
    getDelayedTabs: () => delayedTabs,
    getStoredValue: (key: string) => stored[key],
    callOrder,
    groupedTabIds,
    groupUpdates,
    tabsCreate,
    tabsUpdate,
    tabsGroup,
  };
}

function createRepository(): DeferredHistoryRepository {
  databaseNumber += 1;
  return createDeferredHistoryRepository(new IDBFactory(), `controller-test-${databaseNumber}`);
}

afterEach(() => vi.restoreAllMocks());

describe('delayed history wake flow', () => {
  it('gives tabs scheduled together one batch and groups them only after the full batch wakes', async () => {
    const mock = createMemoryChrome();
    const historyRepository = createRepository();
    const controller = createDelayedTabsController(mock.chromeApi, {
      historyRepository,
      now: () => NOW,
    });
    const sourceTabs = [
      { id: 21, url: 'https://one.example', title: 'One' },
      { id: 22, url: 'https://two.example', title: 'Two' },
    ] as chrome.tabs.Tab[];

    const scheduled = await controller.scheduleTabs(sourceTabs, NOW - 1_000);
    const [first, second] = scheduled.delayedTabs ?? [];
    expect(first?.batchId).toBeTruthy();
    expect(second?.batchId).toBe(first?.batchId);

    await controller.handleAlarm({ name: `delayed-tab-${first?.id}` } as chrome.alarms.Alarm);
    expect(mock.tabsGroup).not.toHaveBeenCalled();
    await controller.handleAlarm({ name: `delayed-tab-${second?.id}` } as chrome.alarms.Alarm);

    expect(mock.getDelayedTabs()).toEqual([]);
    expect(mock.groupedTabIds).toHaveLength(1);
    expect(mock.groupedTabIds[0]).toHaveLength(2);
    expect(mock.groupUpdates[0]).toMatchObject({ color: 'orange' });
    expect(await historyRepository.list()).toHaveLength(2);
    expect(mock.callOrder).toContain('mute:1:true');
    expect(mock.callOrder).toContain('navigate:1:https://one.example');
    expect(mock.callOrder.indexOf('mute:1:true')).toBeLessThan(
      mock.callOrder.indexOf('navigate:1:https://one.example')
    );
  });

  it('reopens only safe stored web URLs, updates the last-open time and creates a named Chrome group', async () => {
    const mock = createMemoryChrome();
    const historyRepository = createRepository();
    await historyRepository.put(makeRecord('one', { batchId: 'old' }));
    await historyRepository.put(
      makeRecord('two', { batchId: 'old', url: 'https://example.com/two' })
    );
    await historyRepository.put(makeRecord('bad', { url: 'javascript:alert(1)' }));
    const controller = createDelayedTabsController(mock.chromeApi, {
      historyRepository,
      now: () => NOW,
    });

    const result = await controller.restoreHistoryTabs(['one', 'two', 'bad'], 'Research tabs');

    expect(result.restoredHistoryCount).toBe(2);
    expect(mock.tabsCreate).toHaveBeenCalledTimes(2);
    expect(mock.groupedTabIds[0]).toHaveLength(2);
    expect(mock.groupUpdates[0]).toMatchObject({ title: 'Research tabs', color: 'orange' });
    expect((await historyRepository.get('one'))?.lastOpenedAt).toBe(NOW);
    expect((await historyRepository.get('one'))?.wakingTabId).toBeUndefined();
  });

  it('keeps tabs muted when optional page access is unavailable', async () => {
    const mock = createMemoryChrome();
    mock.chromeApi.storage.local.set({ historySettings: { retention: 'two-years', pauseMediaOnWake: true } });
    const historyRepository = createRepository();
    const controller = createDelayedTabsController(mock.chromeApi, {
      historyRepository,
      now: () => NOW,
    });
    const tab = { id: 31, url: 'https://quiet.example', title: 'Quiet' } as chrome.tabs.Tab;
    const result = await controller.scheduleTabs([tab], NOW - 1_000);
    const scheduled = result.delayedTabs?.[0];

    await controller.handleAlarm({ name: `delayed-tab-${scheduled?.id}` } as chrome.alarms.Alarm);

    expect(mock.tabsUpdate).toHaveBeenCalledWith(1, { muted: true });
    expect(mock.chromeApi.permissions.contains).toHaveBeenCalled();
    expect(mock.chromeApi.scripting.executeScript).not.toHaveBeenCalled();
  });

  it('pauses HTML media only after optional site access is granted', async () => {
    const mock = createMemoryChrome([], [], true);
    await mock.chromeApi.storage.local.set({ historySettings: { retention: 'two-years', pauseMediaOnWake: true } });
    const historyRepository = createRepository();
    const controller = createDelayedTabsController(mock.chromeApi, {
      historyRepository,
      now: () => NOW,
    });
    const scheduled = await controller.scheduleTabs(
      [{ id: 32, url: 'https://media.example', title: 'Video' } as chrome.tabs.Tab],
      NOW - 1_000
    );

    await controller.handleAlarm({ name: `delayed-tab-${scheduled.delayedTabs?.[0].id}` } as chrome.alarms.Alarm);

    expect(mock.chromeApi.scripting.executeScript).toHaveBeenCalledWith(
      expect.objectContaining({ target: { tabId: 1 }, func: expect.any(Function) })
    );
    expect(mock.callOrder.indexOf('mute:1:true')).toBeLessThan(
      mock.callOrder.indexOf('navigate:1:https://media.example')
    );
    expect(mock.callOrder.indexOf('navigate:1:https://media.example')).toBeLessThan(
      mock.callOrder.indexOf('execute-script')
    );
  });

  it('opens the tab and warns when history storage rejects a new entry', async () => {
    const mock = createMemoryChrome();
    const historyRepository = {
      get: vi.fn(async () => undefined),
      list: vi.fn(async () => []),
      put: vi.fn(async () => { throw new HistoryStorageLimitError(); }),
      delete: vi.fn(async () => undefined),
      deleteMany: vi.fn(async () => undefined),
      clearCompleted: vi.fn(async () => 0),
      cleanupExpired: vi.fn(async () => 0),
      exportFavorites: vi.fn(async () => ({ schemaVersion: 1 as const, exportedAt: NOW, favorites: [] })),
      importFavorites: vi.fn(async () => 0),
      estimateStorage: vi.fn(async () => ({ usage: 0, quota: 100 })),
    } satisfies DeferredHistoryRepository;
    const controller = createDelayedTabsController(mock.chromeApi, {
      historyRepository,
      now: () => NOW,
    });
    const scheduled = await controller.scheduleTabs(
      [{ id: 42, url: 'https://full.example' } as chrome.tabs.Tab],
      NOW - 1_000
    );

    await controller.handleAlarm({ name: `delayed-tab-${scheduled.delayedTabs?.[0].id}` } as chrome.alarms.Alarm);

    expect(mock.tabsCreate).toHaveBeenCalled();
    expect(mock.getDelayedTabs()).toEqual([]);
    expect(mock.getStoredValue('historyStorageWarning')).toBe(true);
  });

  it('resumes an opening tab after a worker restart without creating a duplicate', async () => {
    const pendingTab: DelayedTab = {
      id: 'recover-me',
      batchId: 'recovery-batch',
      url: 'https://recover.example',
      title: 'Recover me',
      createdAt: NOW - 10_000,
      wakeTime: NOW + 60_000,
      status: 'waking',
      wakingTabId: 77,
    };
    const openTab = {
      id: 77,
      url: pendingTab.url,
      mutedInfo: { muted: true },
    } as chrome.tabs.Tab;
    const mock = createMemoryChrome([pendingTab], [openTab]);
    const historyRepository = createRepository();
    await historyRepository.put(
      makeRecord('recover-me', {
        batchId: 'recovery-batch',
        url: pendingTab.url,
        title: pendingTab.title,
        createdAt: pendingTab.createdAt,
        wakeTime: pendingTab.wakeTime,
        status: 'opening',
        wakingTabId: 77,
      })
    );
    const controller = createDelayedTabsController(mock.chromeApi, {
      historyRepository,
      now: () => NOW,
    });

    await controller.reconcileDelayedTabs();

    expect(mock.tabsCreate).not.toHaveBeenCalled();
    expect(mock.getDelayedTabs()).toEqual([]);
    expect((await historyRepository.get('recover-me'))?.status).toBe('awakened');
  });

  it('runs retention immediately on settings change and daily without touching pending tabs', async () => {
    const pending = {
      id: 'still-waiting',
      url: 'https://pending.example',
      createdAt: NOW,
      wakeTime: NOW + DAY,
      status: 'scheduled',
    } as DelayedTab;
    const mock = createMemoryChrome([pending]);
    const historyRepository = createRepository();
    await historyRepository.put(makeRecord('expired', { wokeAt: NOW - 400 * 24 * 60 * 60 * 1000 }));
    await historyRepository.put(
      makeRecord('favorite-expired', {
        wokeAt: NOW - 900 * 24 * 60 * 60 * 1000,
        isFavorite: true,
      })
    );
    const controller = createDelayedTabsController(mock.chromeApi, {
      historyRepository,
      now: () => NOW,
    });

    await controller.updateHistorySettings({ retention: 'one-year', pauseMediaOnWake: false });
    expect(await historyRepository.get('expired')).toBeUndefined();
    expect(await historyRepository.get('favorite-expired')).toBeDefined();
    expect(mock.getDelayedTabs().map((tab) => tab.id)).toEqual(['still-waiting']);

    await historyRepository.put(makeRecord('daily-expired', { wokeAt: NOW - 500 * 24 * 60 * 60 * 1000 }));
    await controller.handleAlarm({ name: 'delayo-history-cleanup' } as chrome.alarms.Alarm);
    expect(await historyRepository.get('daily-expired')).toBeUndefined();
    expect(mock.getDelayedTabs().map((tab) => tab.id)).toEqual(['still-waiting']);
  });

  it('respects muteOnWake when disabled while keeping default muting active', async () => {
    const mock = createMemoryChrome();
    const historyRepository = createRepository();
    const controller = createDelayedTabsController(mock.chromeApi, {
      historyRepository,
      now: () => NOW,
    });
    await controller.updateHistorySettings({
      retention: 'two-years',
      pauseMediaOnWake: false,
      muteOnWake: false,
    });
    const scheduled = await controller.scheduleTabs(
      [{ id: 51, url: 'https://sound.example', title: 'Sound' } as chrome.tabs.Tab],
      NOW - 1_000
    );

    await controller.handleAlarm({ name: `delayed-tab-${scheduled.delayedTabs?.[0].id}` } as chrome.alarms.Alarm);

    expect(mock.callOrder).not.toContain('mute:1:true');
    expect(mock.callOrder).toContain('navigate:1:https://sound.example');
  });

  it('still groups reopened tabs via tabs.group when optional tabGroups API is not granted', async () => {
    const mock = createMemoryChrome();
    (mock.chromeApi as { tabGroups?: typeof chrome.tabGroups }).tabGroups = undefined;
    const historyRepository = createRepository();
    await historyRepository.put(makeRecord('one', { batchId: 'old' }));
    await historyRepository.put(
      makeRecord('two', { batchId: 'old', url: 'https://example.com/two' })
    );
    const controller = createDelayedTabsController(mock.chromeApi, {
      historyRepository,
      now: () => NOW,
    });

    const result = await controller.restoreHistoryTabs(['one', 'two'], 'Research tabs');

    expect(result.restoredHistoryCount).toBe(2);
    expect(mock.tabsCreate).toHaveBeenCalledTimes(2);
    expect(mock.groupedTabIds[0]).toHaveLength(2);
  });
});
