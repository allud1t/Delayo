import {
  DelayedTab,
  DelayedTabsRuntimeResponse,
  DeferredHistoryRecord,
  HistorySettings,
  RecurrencePattern,
} from '@types';
import generateUniqueTabId from '@utils/generateUniqueTabId';
import normalizeDelayedTabs from '@utils/normalizeDelayedTabs';
import { calculateNextWakeTime } from '@utils/recurrence';
import { trackTabDeleted, trackTabWoken } from '../services/analytics';
import {
  createDeferredHistoryRepository,
  DeferredHistoryRepository,
  HistoryStorageLimitError,
  HISTORY_STORAGE_WARNING_THRESHOLD,
} from '../services/deferredHistory';

const DELAYED_TABS_STORAGE_KEY = 'delayedTabs';
const CONTEXT_MENU_ID = 'delay-tab';
const ALARM_PREFIX = 'delayed-tab-';
export const HISTORY_CLEANUP_ALARM = 'delayo-history-cleanup';
const NOTIFICATION_ICON_PATH = 'icons/icon128.png';
const DEFAULT_HISTORY_SETTINGS: HistorySettings = {
  retention: 'two-years',
  pauseMediaOnWake: false,
  muteOnWake: true,
};

type QueueJob<T> = () => Promise<T>;
type DelayedTabStatus = NonNullable<DelayedTab['status']>;

interface WakeOptions {
  notify: boolean;
  rescheduleRecurring: boolean;
}

interface DelayedTabsControllerDependencies {
  historyRepository?: DeferredHistoryRepository;
  now?: () => number;
}

function getAlarmName(tabId: string): string {
  return `${ALARM_PREFIX}${tabId}`;
}

function parseAlarmTabId(alarmName: string): string | null {
  if (!alarmName.startsWith(ALARM_PREFIX)) {
    return null;
  }

  return alarmName.slice(ALARM_PREFIX.length);
}

function getNotificationIconUrl(chromeApi: typeof chrome): string {
  return (
    chromeApi.runtime?.getURL?.(NOTIFICATION_ICON_PATH) ?? NOTIFICATION_ICON_PATH
  );
}

function getDelayedTabStatus(status?: DelayedTab['status']): DelayedTabStatus {
  return status === 'waking' ? 'waking' : 'scheduled';
}

function isValidDelayedTab(tab: Partial<DelayedTab>): tab is DelayedTab {
  return (
    typeof tab.id === 'string' &&
    tab.id.length > 0 &&
    typeof tab.url === 'string' &&
    tab.url.length > 0 &&
    typeof tab.createdAt === 'number' &&
    Number.isFinite(tab.createdAt) &&
    typeof tab.wakeTime === 'number' &&
    Number.isFinite(tab.wakeTime)
  );
}

function toScheduledTab(tab: DelayedTab): DelayedTab {
  return {
    ...tab,
    status: 'scheduled',
  };
}

function toWakingTab(tab: DelayedTab): DelayedTab {
  return {
    ...tab,
    status: 'waking',
  };
}

function replaceTab(
  tabs: DelayedTab[],
  tabId: string,
  replacements: DelayedTab[]
): DelayedTab[] {
  return tabs
    .filter((tab) => tab.id !== tabId)
    .concat(replacements)
    .sort((a, b) => a.wakeTime - b.wakeTime);
}

async function waitForInitialTabReady(
  chromeApi: typeof chrome,
  tab: chrome.tabs.Tab
): Promise<void> {
  const tabId = tab.id;
  if (
    tabId === undefined ||
    (tab.status === 'complete' && tab.url === 'about:blank') ||
    typeof chromeApi.tabs.onUpdated?.addListener !== 'function'
  ) {
    return;
  }

  // Wait for newly created about:blank tabs to finish their initial commit
  // before navigating, otherwise Chromium can abort the next tabs.update URL.
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }
      settled = true;
      chromeApi.tabs.onUpdated.removeListener?.(handleUpdated);
      clearTimeout(timeoutId);
      resolve();
    };

    const handleUpdated: Parameters<typeof chromeApi.tabs.onUpdated.addListener>[0] = (
      updatedTabId,
      _changeInfo,
      updatedTab
    ) => {
      if (updatedTabId === tabId && updatedTab.status === 'complete') {
        finish();
      }
    };

    const timeoutId = setTimeout(finish, 300);
    chromeApi.tabs.onUpdated.addListener(handleUpdated);

    if (typeof chromeApi.tabs.get === 'function') {
      void chromeApi.tabs
        .get(tabId)
        .then((currentTab) => {
          if (currentTab.status === 'complete' && currentTab.url === 'about:blank') {
            finish();
          }
        })
        .catch(finish);
    }
  });
}

function sanitizeDelayedTabs(tabs: DelayedTab[]): DelayedTab[] {
  const uniqueTabs = new Map<string, DelayedTab>();

  for (const tab of normalizeDelayedTabs(tabs)) {
    if (!isValidDelayedTab(tab)) {
      continue;
    }

    if (!uniqueTabs.has(tab.id)) {
      uniqueTabs.set(tab.id, {
        ...tab,
        id: String(tab.id),
        status: getDelayedTabStatus(tab.status),
      });
    }
  }

  return [...uniqueTabs.values()].sort((a, b) => a.wakeTime - b.wakeTime);
}

export interface DelayedTabsController {
  setupContextMenu: () => Promise<void>;
  initializeStorage: () => Promise<void>;
  scheduleTabs: (
    tabs: chrome.tabs.Tab[],
    wakeTime: number,
    recurrencePattern?: RecurrencePattern
  ) => Promise<DelayedTabsRuntimeResponse>;
  wakeTabs: (tabIds: string[]) => Promise<DelayedTabsRuntimeResponse>;
  removeTabs: (tabIds: string[]) => Promise<DelayedTabsRuntimeResponse>;
  handleAlarm: (alarm: chrome.alarms.Alarm) => Promise<void>;
  reconcileDelayedTabs: () => Promise<DelayedTabsRuntimeResponse>;
  restoreHistoryTabs: (
    historyIds: string[],
    groupTitle?: string
  ) => Promise<DelayedTabsRuntimeResponse>;
  updateHistorySettings: (settings: HistorySettings) => Promise<void>;
  clearHistory: () => Promise<number>;
}

export function createDelayedTabsController(
  chromeApi: typeof chrome = chrome,
  dependencies: DelayedTabsControllerDependencies = {}
): DelayedTabsController {
  const historyRepository =
    dependencies.historyRepository ?? createDeferredHistoryRepository();
  const historyAvailable =
    dependencies.historyRepository !== undefined || typeof indexedDB !== 'undefined';
  const now = dependencies.now ?? Date.now;
  const queue: Array<() => Promise<void>> = [];
  let isProcessingQueue = false;

  async function processQueue(): Promise<void> {
    if (isProcessingQueue) {
      return;
    }

    isProcessingQueue = true;

    while (queue.length > 0) {
      const job = queue.shift();

      if (!job) {
        continue;
      }

      await job();
    }

    isProcessingQueue = false;
  }

  function enqueue<T>(job: QueueJob<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      queue.push(async () => {
        try {
          resolve(await job());
        } catch (error) {
          reject(error);
        }
      });

      void processQueue();
    });
  }

  async function loadDelayedTabs(): Promise<DelayedTab[]> {
    const { delayedTabs = [] } = await chromeApi.storage.local.get(
      DELAYED_TABS_STORAGE_KEY
    );

    return sanitizeDelayedTabs(delayedTabs as DelayedTab[]);
  }

  async function saveDelayedTabs(tabs: DelayedTab[]): Promise<DelayedTab[]> {
    const sanitizedTabs = sanitizeDelayedTabs(tabs);

    await chromeApi.storage.local.set({
      [DELAYED_TABS_STORAGE_KEY]: sanitizedTabs,
    });

    return sanitizedTabs;
  }

  async function clearAlarms(tabIds: Iterable<string>): Promise<void> {
    for (const tabId of tabIds) {
      await chromeApi.alarms.clear(getAlarmName(tabId));
    }
  }

  async function createAlarm(tab: DelayedTab): Promise<void> {
    await chromeApi.alarms.create(getAlarmName(tab.id), {
      when: tab.wakeTime,
    });
  }

  async function createAlarms(tabs: DelayedTab[]): Promise<void> {
    for (const tab of tabs) {
      await createAlarm(tab);
    }
  }

  function isWebUrl(url: string | undefined): url is string {
    if (!url) return false;
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  async function setHistoryStorageWarning(value: boolean): Promise<void> {
    try {
      await chromeApi.storage.local.set({ historyStorageWarning: value });
    } catch {
      // The warning is best effort; it must not block waking a tab.
    }
  }

  async function readHistorySettings(): Promise<HistorySettings> {
    try {
      const { historySettings } = await chromeApi.storage.local.get('historySettings');
      if (
        historySettings &&
        ['one-year', 'two-years', 'until-cleared'].includes(historySettings.retention) &&
        typeof historySettings.pauseMediaOnWake === 'boolean'
      ) {
        return {
          retention: historySettings.retention,
          pauseMediaOnWake: historySettings.pauseMediaOnWake,
          muteOnWake:
            typeof historySettings.muteOnWake === 'boolean'
              ? historySettings.muteOnWake
              : true,
        };
      }
    } catch {
      // Defaults preserve the wake flow if storage is temporarily unavailable.
    }
    return DEFAULT_HISTORY_SETTINGS;
  }

  function makeHistoryRecord(tab: DelayedTab, at: number): DeferredHistoryRecord | null {
    if (!isWebUrl(tab.url)) return null;
    return {
      id: tab.id,
      batchId: tab.batchId || tab.id,
      url: tab.url,
      title: tab.title,
      favicon: tab.favicon,
      createdAt: tab.createdAt,
      wakeTime: tab.wakeTime,
      wokeAt: at,
      status: 'opening',
      isFavorite: false,
      isRecurring: tab.isRecurring,
      recurrencePattern: tab.recurrencePattern,
    };
  }

  async function saveHistoryRecord(
    record: DeferredHistoryRecord | null
  ): Promise<boolean> {
    if (!record || !historyAvailable) return false;
    try {
      await historyRepository.put(record);
      const estimate = await historyRepository.estimateStorage();
      const warning =
        estimate.quota > 0 &&
        estimate.usage / estimate.quota >= HISTORY_STORAGE_WARNING_THRESHOLD;
      await setHistoryStorageWarning(warning);
      return true;
    } catch (error) {
      await setHistoryStorageWarning(true);
      if (!(error instanceof HistoryStorageLimitError)) {
        console.error('Failed to save Delayo history record:', error);
      }
      return false;
    }
  }

  async function pausePageMedia(
    tabId: number,
    url: string,
    historySettings?: HistorySettings
  ): Promise<void> {
    const settings = historySettings ?? (await readHistorySettings());
    if (!settings.pauseMediaOnWake || !chromeApi.scripting || !chromeApi.permissions) return;

    try {
      const hasAccess = await chromeApi.permissions.contains({
        permissions: ['scripting'],
        origins: ['http://*/*', 'https://*/*'],
      });
      if (!hasAccess || !isWebUrl(url)) return;

      await chromeApi.scripting.executeScript({
        target: { tabId },
        func: () => {
          document.querySelectorAll('audio, video').forEach((media) => {
            (media as HTMLMediaElement).pause();
          });
        },
      });
    } catch {
      // Tab muting remains active if an origin denies or blocks page injection.
    }
  }

  async function openTab(
    tab: DelayedTab,
    {
      notify,
      onTabReady,
    }: Pick<WakeOptions, 'notify'> & { onTabReady: (tabId: number) => Promise<void> }
  ): Promise<number | undefined> {
    if (!tab.url) return undefined;

    let createdTab: chrome.tabs.Tab | undefined;
    let reusedExistingTab = false;

    if (tab.wakingTabId && chromeApi.tabs.get) {
      try {
        const existing = await chromeApi.tabs.get(tab.wakingTabId);
        if (
          existing.id &&
          (existing.url === tab.url ||
            existing.url === 'about:blank' ||
            existing.url === 'chrome://newtab/')
        ) {
          createdTab = existing;
          reusedExistingTab = true;
        }
      } catch {
        // The tab was closed during worker suspension; create a fresh one below.
      }
    }

    if (!createdTab && typeof chromeApi.tabs.update !== 'function') {
      createdTab = await chromeApi.tabs.create({ url: tab.url, active: false });
      if (createdTab.id) await onTabReady(createdTab.id);
    } else if (!createdTab) {
      createdTab = await chromeApi.tabs.create({ url: 'about:blank', active: false });
    }

    if (!createdTab.id) throw new Error('Chrome did not return an ID for the awakened tab');
    const tabId = createdTab.id;

    const historySettings = await readHistorySettings();
    const shouldMute = historySettings.muteOnWake !== false;

    if (typeof chromeApi.tabs.update === 'function') {
      if (shouldMute) {
        await chromeApi.tabs.update(tabId, { muted: true });
      }
      if (!reusedExistingTab) {
        await waitForInitialTabReady(chromeApi, createdTab);
      }
      await onTabReady(tabId);
      if (!reusedExistingTab || createdTab.url !== tab.url) {
        await chromeApi.tabs.update(tabId, { url: tab.url });
      }
    }

    await pausePageMedia(tabId, tab.url, historySettings);

    if (notify) {
      try {
        await chromeApi.notifications.create({
          type: 'basic',
          iconUrl: getNotificationIconUrl(chromeApi),
          title: 'Tab Awakened!',
          message: `Your ${tab.isRecurring ? 'recurring' : 'delayed'} tab "${tab.title}" is now open.`,
        });
      } catch {
        // Notification failures should not roll back the wake flow.
      }
    }

    return tabId;
  }

  async function groupHistoryBatch(
    batchId: string,
    remainingTabs: DelayedTab[],
    explicitTitle?: string
  ): Promise<void> {
    if (!historyAvailable) return;
    const dueSiblingsRemain = remainingTabs.some(
      (tab) => (tab.batchId || tab.id) === batchId && tab.wakeTime <= now()
    );
    if (dueSiblingsRemain) return;

    let records: DeferredHistoryRecord[];
    try {
      records = (await historyRepository.list()).filter(
        (record) => record.batchId === batchId && record.status === 'awakened' && record.wakingTabId
      );
    } catch {
      return;
    }

    const validTabIds: number[] = [];
    for (const record of records) {
      if (record.wakingTabId && chromeApi.tabs.get) {
        try {
          await chromeApi.tabs.get(record.wakingTabId);
          validTabIds.push(record.wakingTabId);
        } catch {
          // The user closed the tab before the rest of the batch woke.
        }
      } else if (record.wakingTabId) {
        validTabIds.push(record.wakingTabId);
      }
    }

    if (validTabIds.length > 1 && typeof chromeApi.tabs.group === 'function') {
      try {
        const groupId = await chromeApi.tabs.group({ tabIds: validTabIds });
        const title = explicitTitle?.trim().slice(0, 100) ||
          `Delayo · ${new Date(now()).toLocaleDateString()}`;
        if (chromeApi.tabGroups?.update) {
          await chromeApi.tabGroups.update(groupId, { title, color: 'orange' });
        }
      } catch {
        // The tabs still opened; grouping is an enhancement and may be unavailable.
      }
    }

    for (const record of records) {
      const completedRecord = { ...record };
      delete completedRecord.wakingTabId;
      await saveHistoryRecord(completedRecord);
    }
  }

  async function reopenBrowserTabs(tabs: chrome.tabs.Tab[]): Promise<void> {
    for (const tab of tabs) {
      if (!tab.url) {
        continue;
      }

      try {
        await chromeApi.tabs.create({ url: tab.url });
      } catch {
        // Best-effort rollback for tabs already closed during scheduling.
      }
    }
  }

  function buildScheduledTab(
    tab: chrome.tabs.Tab,
    batchId: string,
    wakeTime: number,
    recurrencePattern?: RecurrencePattern
  ): DelayedTab | null {
    if (!tab.id || !tab.url) {
      return null;
    }

    return {
      id: generateUniqueTabId(),
      batchId,
      url: tab.url,
      title: tab.title,
      favicon: tab.favIconUrl,
      createdAt: Date.now(),
      wakeTime,
      status: 'scheduled',
      isRecurring: Boolean(recurrencePattern),
      recurrencePattern,
    };
  }

  function buildRecurringReschedule(tab: DelayedTab): DelayedTab | null {
    if (!tab.isRecurring || !tab.recurrencePattern) {
      return null;
    }

    const nextWakeTime = calculateNextWakeTime(tab.recurrencePattern);

    if (!nextWakeTime) {
      return null;
    }

    return {
      ...tab,
      id: generateUniqueTabId(),
      wakeTime: nextWakeTime,
      status: 'scheduled',
      wakingTabId: undefined,
      isRecurring: true,
    };
  }

  async function processWakeTarget(
    currentTabs: DelayedTab[],
    tab: DelayedTab,
    options: WakeOptions
  ): Promise<DelayedTab[]> {
    const originalTab = toScheduledTab(tab);
    let wakingTab = toWakingTab(originalTab);
    let workingTabs = await saveDelayedTabs(
      replaceTab(currentTabs, originalTab.id, [wakingTab])
    );
    const settings = await readHistorySettings();
    try {
      if (historyAvailable) await historyRepository.cleanupExpired(settings.retention, now());
    } catch {
      // Expiry cleanup must not delay or cancel an otherwise valid wake.
    }

    let historyRecord = makeHistoryRecord(originalTab, now());
    let historyStored = false;
    if (historyRecord && historyAvailable) {
      try {
        const existing = await historyRepository.get(originalTab.id);
        if (existing) historyRecord = existing;
      } catch {
        // If the history store is unavailable, the tab still needs to wake.
      }
      historyStored = await saveHistoryRecord(historyRecord);
    }

    try {
      const openedTabId = await openTab(originalTab, {
        notify: options.notify,
        onTabReady: async (tabId) => {
          wakingTab = { ...wakingTab, wakingTabId: tabId };
          workingTabs = await saveDelayedTabs(
            replaceTab(workingTabs, originalTab.id, [wakingTab])
          );
          if (historyRecord) {
            historyRecord = { ...historyRecord, wakingTabId: tabId, status: 'opening' };
            historyStored = await saveHistoryRecord(historyRecord);
          }
        },
      });
      if (!openedTabId) throw new Error('The delayed tab has no URL');
      if (historyRecord && historyStored) {
        historyStored = await saveHistoryRecord({
          ...historyRecord,
          wakingTabId: openedTabId,
          status: 'awakened',
        });
        if (historyStored) historyRecord = { ...historyRecord, wakingTabId: openedTabId, status: 'awakened' };
      }
      void trackTabWoken(1);
    } catch {
      if (historyStored && historyRecord?.status === 'opening') {
        try {
          await historyRepository.delete(historyRecord.id);
        } catch {
          // A failed wake should not be represented as completed history.
        }
      }
      const resetTab = { ...originalTab, status: 'scheduled' as const, wakingTabId: undefined };
      return saveDelayedTabs(replaceTab(workingTabs, originalTab.id, [resetTab]));
    }

    let replacementTabs: DelayedTab[] = [];
    let clearOriginalAlarm = true;
    let createdRecurringAlarmId: string | null = null;

    if (options.rescheduleRecurring) {
      const rescheduledTab = buildRecurringReschedule(originalTab);

      if (rescheduledTab) {
        try {
          await createAlarm(rescheduledTab);
          createdRecurringAlarmId = rescheduledTab.id;
          replacementTabs = [rescheduledTab];
        } catch {
          replacementTabs = [originalTab];
          clearOriginalAlarm = false;
        }
      }
    }

    const finalizedTabs = replaceTab(workingTabs, originalTab.id, replacementTabs);

    try {
      workingTabs = await saveDelayedTabs(finalizedTabs);

      if (clearOriginalAlarm) {
        await clearAlarms([originalTab.id]);
      }

      await groupHistoryBatch(historyRecord?.batchId ?? originalTab.batchId ?? originalTab.id, workingTabs);

      return workingTabs;
    } catch {
      if (createdRecurringAlarmId) {
        await clearAlarms([createdRecurringAlarmId]);
      }

      const resetTab = { ...originalTab, status: 'scheduled' as const, wakingTabId: undefined };
      return saveDelayedTabs(replaceTab(workingTabs, originalTab.id, [resetTab]));
    }
  }

  async function wakeStoredTabs(
    tabIds: string[],
    options: WakeOptions
  ): Promise<DelayedTabsRuntimeResponse> {
    return enqueue(async () => {
      const requestedIds = new Set(tabIds.map(String));
      const delayedTabs = await loadDelayedTabs();
      const tabsToWake = delayedTabs.filter((tab) => requestedIds.has(tab.id));

      let currentTabs = delayedTabs;

      for (const tab of tabsToWake) {
        const latestTab = currentTabs.find((currentTab) => currentTab.id === tab.id);

        if (!latestTab) {
          continue;
        }

        currentTabs = await processWakeTarget(currentTabs, latestTab, options);
      }

      return {
        success: true,
        delayedTabs: currentTabs,
      };
    });
  }

  async function synchronizeAlarms(persistedTabs: DelayedTab[]): Promise<void> {
    const alarms = await chromeApi.alarms.getAll();
    const currentTime = now();
    const futureTabs = persistedTabs.filter(
      (tab) => tab.status !== 'waking' && tab.wakeTime > currentTime
    );
    const futureTabIds = new Set(futureTabs.map((tab) => tab.id));
    const alarmTabIds = new Set<string>();

    for (const alarm of alarms) {
      const tabId = parseAlarmTabId(alarm.name);

      if (!tabId) {
        continue;
      }

      alarmTabIds.add(tabId);

      if (!futureTabIds.has(tabId)) {
        await chromeApi.alarms.clear(alarm.name);
      }
    }

    const missingAlarms = futureTabs.filter((tab) => !alarmTabIds.has(tab.id));
    await createAlarms(missingAlarms);
  }

  async function setupContextMenu(): Promise<void> {
    await chromeApi.contextMenus.removeAll();
    await chromeApi.contextMenus.create({
      id: CONTEXT_MENU_ID,
      title: 'Delay this tab',
      contexts: ['page'],
    });
  }

  async function initializeStorage(): Promise<void> {
    const { delayedTabs, historySettings } = await chromeApi.storage.local.get([
      DELAYED_TABS_STORAGE_KEY,
      'historySettings',
    ]);

    if (!Array.isArray(delayedTabs)) {
      await chromeApi.storage.local.set({ [DELAYED_TABS_STORAGE_KEY]: [] });
    }
    if (!historySettings) {
      await chromeApi.storage.local.set({ historySettings: DEFAULT_HISTORY_SETTINGS });
    }
    await chromeApi.alarms.create(HISTORY_CLEANUP_ALARM, { periodInMinutes: 24 * 60 });
  }

  async function scheduleTabs(
    tabs: chrome.tabs.Tab[],
    wakeTime: number,
    recurrencePattern?: RecurrencePattern
  ): Promise<DelayedTabsRuntimeResponse> {
    return enqueue(async () => {
      const delayedTabs = await loadDelayedTabs();
      const batchId = generateUniqueTabId();
      const newDelayedTabs = tabs
        .map((tab) => buildScheduledTab(tab, batchId, wakeTime, recurrencePattern))
        .filter((tab): tab is DelayedTab => tab !== null);

      if (newDelayedTabs.length === 0) {
        return {
          success: true,
          delayedTabs,
        };
      }

      const createdAlarmIds: string[] = [];
      const removedTabs: chrome.tabs.Tab[] = [];

      try {
        for (const delayedTab of newDelayedTabs) {
          await createAlarm(delayedTab);
          createdAlarmIds.push(delayedTab.id);
        }

        for (const tab of tabs) {
          if (!tab.id || !tab.url) {
            continue;
          }

          await chromeApi.tabs.remove(tab.id);
          removedTabs.push(tab);
        }

        const persistedTabs = await saveDelayedTabs(delayedTabs.concat(newDelayedTabs));

        return {
          success: true,
          delayedTabs: persistedTabs,
        };
      } catch (error) {
        if (createdAlarmIds.length > 0) {
          await clearAlarms(createdAlarmIds);
        }

        if (removedTabs.length > 0) {
          await reopenBrowserTabs(removedTabs);
        }

        throw error;
      }
    });
  }

  async function removeTabs(
    tabIds: string[]
  ): Promise<DelayedTabsRuntimeResponse> {
    return enqueue(async () => {
      const removedIds = new Set(tabIds.map(String));
      const delayedTabs = await loadDelayedTabs();
      const removedTabs = delayedTabs.filter((tab) => removedIds.has(tab.id));
      const updatedTabs = delayedTabs.filter((tab) => !removedIds.has(tab.id));
      const persistedTabs = await saveDelayedTabs(updatedTabs);

      await clearAlarms(removedIds);
      if (removedTabs.length > 0) {
        void trackTabDeleted(removedTabs.length);
      }

      return {
        success: true,
        delayedTabs: persistedTabs,
      };
    });
  }

  async function runHistoryCleanup(): Promise<number> {
    if (!historyAvailable) return 0;
    const settings = await readHistorySettings();
    const removed = await historyRepository.cleanupExpired(settings.retention, now());
    const estimate = await historyRepository.estimateStorage();
    await setHistoryStorageWarning(
      estimate.quota > 0 &&
        estimate.usage / estimate.quota >= HISTORY_STORAGE_WARNING_THRESHOLD
    );
    return removed;
  }

  async function updateHistorySettings(settings: HistorySettings): Promise<void> {
    if (
      !['one-year', 'two-years', 'until-cleared'].includes(settings.retention) ||
      typeof settings.pauseMediaOnWake !== 'boolean' ||
      (settings.muteOnWake !== undefined && typeof settings.muteOnWake !== 'boolean')
    ) {
      throw new Error('Invalid history settings');
    }

    const normalized: HistorySettings = {
      retention: settings.retention,
      pauseMediaOnWake: settings.pauseMediaOnWake,
      muteOnWake: settings.muteOnWake ?? true,
    };

    await chromeApi.storage.local.set({ historySettings: normalized });
    if (!historyAvailable) return;
    await historyRepository.cleanupExpired(normalized.retention, now());
    const estimate = await historyRepository.estimateStorage();
    await setHistoryStorageWarning(
      estimate.quota > 0 &&
        estimate.usage / estimate.quota >= HISTORY_STORAGE_WARNING_THRESHOLD
    );
  }

  async function clearHistory(): Promise<number> {
    if (!historyAvailable) return 0;
    const count = await historyRepository.clearCompleted();
    await setHistoryStorageWarning(false);
    return count;
  }

  async function restoreHistoryTabs(
    historyIds: string[],
    groupTitle?: string
  ): Promise<DelayedTabsRuntimeResponse> {
    return enqueue(async () => {
      if (
        !Array.isArray(historyIds) ||
        historyIds.length === 0 ||
        historyIds.length > 50 ||
        historyIds.some((id) => typeof id !== 'string' || id.length > 128)
      ) {
        throw new Error('Select between 1 and 50 history items to open.');
      }

      const ids = [...new Set(historyIds)];
      const records: DeferredHistoryRecord[] = [];
      for (const id of ids) {
        const record = await historyRepository.get(id);
        if (record?.status === 'awakened' && isWebUrl(record.url)) records.push(record);
      }

      const opened: Array<{ record: DeferredHistoryRecord; tabId: number }> = [];
      for (const record of records) {
        try {
          const temporaryTab: DelayedTab = {
            id: record.id,
            batchId: record.batchId,
            url: record.url,
            title: record.title,
            favicon: record.favicon,
            createdAt: record.createdAt,
            wakeTime: record.wakeTime,
          };
          const tabId = await openTab(temporaryTab, {
            notify: false,
            onTabReady: async () => undefined,
          });
          if (!tabId) continue;
          const updatedRecord: DeferredHistoryRecord = {
            ...record,
            lastOpenedAt: now(),
            wakingTabId: tabId,
          };
          await historyRepository.put(updatedRecord);
          const estimate = await historyRepository.estimateStorage();
          await setHistoryStorageWarning(
            estimate.quota > 0 &&
              estimate.usage / estimate.quota >= HISTORY_STORAGE_WARNING_THRESHOLD
          );
          opened.push({ record: updatedRecord, tabId });
        } catch (error) {
          // Continue restoring the remaining selected records if one URL fails.
          if (
            error instanceof HistoryStorageLimitError ||
            (error instanceof Error && error.name === 'QuotaExceededError')
          ) {
            await setHistoryStorageWarning(true);
          }
        }
      }

      if (opened.length > 1 && typeof chromeApi.tabs.group === 'function') {
        try {
          const groupId = await chromeApi.tabs.group({
            tabIds: opened.map(({ tabId }) => tabId),
          });
          const title = groupTitle?.trim().slice(0, 100) ||
            `Delayo · ${new Date(now()).toLocaleDateString()}`;
          if (chromeApi.tabGroups?.update) {
            await chromeApi.tabGroups.update(groupId, { title, color: 'orange' });
          }
        } catch {
          // Keep restored tabs open even if Chrome declines the group operation.
        }
      }

      for (const { record } of opened) {
        const cleanRecord = { ...record };
        delete cleanRecord.wakingTabId;
        try {
          await historyRepository.put(cleanRecord);
        } catch {
          await setHistoryStorageWarning(true);
        }
      }

      return { success: true, restoredHistoryCount: opened.length };
    });
  }

  async function handleAlarm(alarm: chrome.alarms.Alarm): Promise<void> {
    if (alarm.name === HISTORY_CLEANUP_ALARM) {
      try {
        await runHistoryCleanup();
      } catch (error) {
        console.error('Failed to clean Delayo history:', error);
      }
      return;
    }

    const tabId = parseAlarmTabId(alarm.name);

    if (!tabId) {
      return;
    }

    await wakeStoredTabs([tabId], {
      notify: true,
      rescheduleRecurring: true,
    });
  }

  async function reconcileDelayedTabs(): Promise<DelayedTabsRuntimeResponse> {
    return enqueue(async () => {
      const delayedTabs = await loadDelayedTabs();
      const recoveredTabs = delayedTabs.map((tab) =>
        tab.status === 'waking' && !tab.wakingTabId
          ? { ...tab, status: 'scheduled' as const }
          : tab
      );
      const needsRecovery = recoveredTabs.some(
        (tab, index) => tab.status !== delayedTabs[index]?.status
      );
      let currentTabs = needsRecovery ? await saveDelayedTabs(recoveredTabs) : recoveredTabs;
      const reconciliationTime = now();
      const dueTabIds = currentTabs
        .filter(
          (tab) =>
            (tab.status === 'waking' && Boolean(tab.wakingTabId)) ||
            tab.wakeTime <= reconciliationTime
        )
        .map((tab) => tab.id);

      for (const tabId of dueTabIds) {
        const currentTab = currentTabs.find((tab) => tab.id === tabId);

        if (
          !currentTab ||
          (currentTab.status !== 'waking' && currentTab.wakeTime > reconciliationTime)
        ) {
          continue;
        }

        currentTabs = await processWakeTarget(currentTabs, currentTab, {
          notify: false,
          rescheduleRecurring: true,
        });
      }

      const persistedTabs = await saveDelayedTabs(currentTabs);
      await synchronizeAlarms(persistedTabs);

      return {
        success: true,
        delayedTabs: persistedTabs,
      };
    });
  }

  return {
    setupContextMenu,
    initializeStorage,
    scheduleTabs,
    wakeTabs: (tabIds) =>
      wakeStoredTabs(tabIds, {
        notify: false,
        rescheduleRecurring: false,
      }),
    removeTabs,
    handleAlarm,
    reconcileDelayedTabs,
    restoreHistoryTabs,
    updateHistorySettings,
    clearHistory,
  };
}
