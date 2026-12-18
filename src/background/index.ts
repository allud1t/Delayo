import { DelayedTabsRuntimeMessage, DelayedTabsRuntimeResponse } from '@types';

import { createDelayedTabsController } from './delayedTabsController';

const delayedTabsController = createDelayedTabsController();
let bootstrapPromise: Promise<void> | undefined;

async function bootstrapDelayedTabs(): Promise<void> {
  await delayedTabsController.initializeStorage();
  await delayedTabsController.reconcileDelayedTabs();
}

function runBootstrapDelayedTabs(): Promise<void> {
  if (!bootstrapPromise) {
    bootstrapPromise = bootstrapDelayedTabs().catch((error: unknown) => {
      bootstrapPromise = undefined;
      throw error;
    });
  }

  return bootstrapPromise;
}

function logBootstrapError(error: unknown): void {
  console.error('Failed to bootstrap delayed tabs:', error);
}

function runAfterBootstrap<T>(operation: () => Promise<T>): Promise<T> {
  return runBootstrapDelayedTabs().then(operation);
}

void runBootstrapDelayedTabs().catch(logBootstrapError);

chrome.runtime.onInstalled.addListener(({ reason }) => {
  void runBootstrapDelayedTabs()
    .then(async () => {
      if (reason === 'install' || reason === 'update') {
        await delayedTabsController.setupContextMenu();
      }
    })
    .catch(logBootstrapError);
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'delay-tab' && tab?.id) {
    await chrome.action.openPopup();
  }
});

chrome.alarms.onAlarm.addListener((alarm) => {
  void runAfterBootstrap(() => delayedTabsController.handleAlarm(alarm)).catch(
    logBootstrapError
  );
});

chrome.runtime.onStartup.addListener(() => {
  void runBootstrapDelayedTabs().catch(logBootstrapError);
});

chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  const delayedTabsRequest = request as DelayedTabsRuntimeMessage;

  if (delayedTabsRequest.action === 'schedule-tabs') {
    void runAfterBootstrap(() =>
      delayedTabsController.scheduleTabs(
        delayedTabsRequest.tabs,
        delayedTabsRequest.wakeTime,
        delayedTabsRequest.recurrencePattern
      )
    )
      .then(sendResponse)
      .catch((error: unknown) => {
        sendResponse({
          success: false,
          error:
            error instanceof Error ? error.message : 'Failed to schedule tabs',
        } satisfies DelayedTabsRuntimeResponse);
      });

    return true;
  }

  if (delayedTabsRequest.action === 'wake-tabs') {
    void runAfterBootstrap(() =>
      delayedTabsController.wakeTabs(delayedTabsRequest.tabIds)
    )
      .then(sendResponse)
      .catch((error: unknown) => {
        sendResponse({
          success: false,
          error: error instanceof Error ? error.message : 'Failed to wake tabs',
        } satisfies DelayedTabsRuntimeResponse);
      });

    return true;
  }

  if (delayedTabsRequest.action === 'remove-tabs') {
    void runAfterBootstrap(() =>
      delayedTabsController.removeTabs(delayedTabsRequest.tabIds)
    )
      .then(sendResponse)
      .catch((error: unknown) => {
        sendResponse({
          success: false,
          error:
            error instanceof Error ? error.message : 'Failed to remove tabs',
        } satisfies DelayedTabsRuntimeResponse);
      });

    return true;
  }

  if (delayedTabsRequest.action === 'reconcile-delayed-tabs') {
    void runAfterBootstrap(() => delayedTabsController.reconcileDelayedTabs())
      .then(sendResponse)
      .catch((error: unknown) => {
        sendResponse({
          success: false,
          error:
            error instanceof Error
              ? error.message
              : 'Failed to reconcile delayed tabs',
        } satisfies DelayedTabsRuntimeResponse);
      });

    return true;
  }

  if (delayedTabsRequest.action === 'restore-history-tabs') {
    void runAfterBootstrap(() =>
      delayedTabsController.restoreHistoryTabs(
        delayedTabsRequest.historyIds,
        delayedTabsRequest.groupTitle
      )
    )
      .then(sendResponse)
      .catch((error: unknown) => {
        sendResponse({
          success: false,
          error:
            error instanceof Error
              ? error.message
              : 'Failed to restore history tabs',
        } satisfies DelayedTabsRuntimeResponse);
      });
    return true;
  }

  if (delayedTabsRequest.action === 'update-history-settings') {
    void runAfterBootstrap(() =>
      delayedTabsController.updateHistorySettings(delayedTabsRequest.settings)
    )
      .then(() =>
        sendResponse({ success: true } satisfies DelayedTabsRuntimeResponse)
      )
      .catch((error: unknown) => {
        sendResponse({
          success: false,
          error:
            error instanceof Error
              ? error.message
              : 'Failed to update history settings',
        } satisfies DelayedTabsRuntimeResponse);
      });
    return true;
  }

  if (delayedTabsRequest.action === 'clear-history') {
    void runAfterBootstrap(() => delayedTabsController.clearHistory())
      .then((clearedHistoryCount) =>
        sendResponse({
          success: true,
          clearedHistoryCount,
        } satisfies DelayedTabsRuntimeResponse)
      )
      .catch((error: unknown) => {
        sendResponse({
          success: false,
          error:
            error instanceof Error ? error.message : 'Failed to clear history',
        } satisfies DelayedTabsRuntimeResponse);
      });
    return true;
  }

  return undefined;
});
