import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, join, resolve as resolvePath } from 'node:path';
import type { BrowserContext, Page } from '@playwright/test';
import type { Server } from 'node:http';
import { chromium, expect, test } from '@playwright/test';

const extensionPath = resolvePath(process.cwd(), 'dist');
const now = Date.parse('2026-12-17T12:00:00.000Z');
const day = 24 * 60 * 60 * 1000;

interface E2EEnvironment {
  context: BrowserContext;
  extensionOrigin: string;
  optionsPage: Page;
  userDataDir: string;
  server: Server;
  siteOrigin: string;
  pageErrors: string[];
}

async function startTestSite(): Promise<{
  server: Server;
  siteOrigin: string;
}> {
  const server = createServer((request, response) => {
    if (request.url === '/favicon.svg') {
      response.writeHead(200, { 'content-type': 'image/svg+xml' });
      response.end(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="4" fill="#ff7a00"/><path d="M4 3h3.5a5 5 0 0 1 0 10H4z" fill="white"/></svg>'
      );
      return;
    }
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(
      '<!doctype html><link rel="icon" href="/favicon.svg"><title>Delayo test page</title><main>Delayo history e2e page</main>'
    );
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string')
    throw new Error('Test site failed to start');
  return { server, siteOrigin: `http://127.0.0.1:${address.port}` };
}

async function launchExtension(): Promise<E2EEnvironment> {
  const { server, siteOrigin } = await startTestSite();
  const userDataDir = await mkdtemp(join(tmpdir(), 'delayo-e2e-'));
  let launchedContext: BrowserContext | undefined;
  try {
    const launchOptions: Parameters<
      typeof chromium.launchPersistentContext
    >[1] = {
      headless: false,
      locale: 'en-US',
      args: [
        `--disable-extensions-except=${extensionPath}`,
        `--load-extension=${extensionPath}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-sync',
      ],
    };

    const context = await chromium.launchPersistentContext(
      userDataDir,
      launchOptions
    );
    launchedContext = context;
    const pageErrors: string[] = [];
    context.on('page', (page) => {
      page.on('pageerror', (error) => {
        pageErrors.push(`${page.url()}: ${error.message}`);
        console.error(`Browser page error (${page.url()}):`, error);
      });
      page.on('console', (message) => {
        if (message.type() === 'error') {
          console.error(
            `Browser console error (${page.url()}):`,
            message.text()
          );
        }
      });
    });
    const serviceWorker =
      context.serviceWorkers()[0] ??
      (await context
        .waitForEvent('serviceworker', { timeout: 2_000 })
        .catch(() => undefined));
    if (!serviceWorker) {
      const debugPage = await context.newPage();
      await debugPage.goto('chrome://extensions/');
      await debugPage.waitForTimeout(1_000);
      const extensionPageText = await debugPage
        .locator('body')
        .innerText()
        .catch(() => '');
      throw new Error(
        `Delayo service worker did not start. chrome://extensions says: ${extensionPageText}`
      );
    }
    const extensionOrigin = `chrome-extension://${new URL(serviceWorker.url()).hostname}`;
    const optionsPage = await context.newPage();
    await optionsPage.setViewportSize({ width: 1280, height: 950 });
    await optionsPage.goto(`${extensionOrigin}/public/html/options.html`);
    const bootstrapResult = await optionsPage.evaluate(async () =>
      chrome.runtime.sendMessage({ action: 'reconcile-delayed-tabs' })
    );
    if (!bootstrapResult?.success) {
      throw new Error(
        'Delayo background did not finish bootstrapping before test setup'
      );
    }
    await optionsPage.evaluate(
      async ({
        favicon: pageFavicon,
        now: currentTime,
        day: dayMs,
        siteOrigin: origin,
      }) => {
        await chrome.storage.local.set({
          savedLanguage: 'en',
          theme: 'light',
          onboardingCompleted: true,
          historySettings: { retention: 'two-years', pauseMediaOnWake: false },
          historyStorageWarning: false,
          delayedTabs: [
            {
              id: 'pending-tab',
              batchId: 'pending-batch',
              url: `${origin}/article`,
              title: 'Pending article',
              favicon: pageFavicon,
              createdAt: currentTime - dayMs,
              wakeTime: currentTime + dayMs,
              status: 'scheduled',
            },
          ],
        });

        const historyRecords = [
          {
            id: 'older-favorite',
            batchId: 'old-favorite-batch',
            url: `${origin}/favorite`,
            title: 'Older favorite',
            favicon: pageFavicon,
            createdAt: currentTime - 900 * dayMs,
            wakeTime: currentTime - 850 * dayMs,
            wokeAt: currentTime - 800 * dayMs,
            status: 'awakened',
            isFavorite: true,
          },
          {
            id: 'old-regular',
            batchId: 'old-regular-batch',
            url: `${origin}/old`,
            title: 'Old regular tab',
            favicon: pageFavicon,
            createdAt: currentTime - 900 * dayMs,
            wakeTime: currentTime - 850 * dayMs,
            wokeAt: currentTime - 800 * dayMs,
            status: 'awakened',
            isFavorite: false,
          },
          {
            id: 'recent-tab',
            batchId: 'recent-batch',
            url: `${origin}/recent`,
            title: 'Recent tab',
            favicon: pageFavicon,
            createdAt: currentTime - 5 * dayMs,
            wakeTime: currentTime - 4 * dayMs,
            wokeAt: currentTime - 3 * dayMs,
            status: 'awakened',
            isFavorite: false,
          },
        ];

        const database = await new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open('delayo-history', 1);
          request.onupgradeneeded = () => {
            const store = request.result.createObjectStore('records', {
              keyPath: 'id',
            });
            store.createIndex('wokeAt', 'wokeAt');
            store.createIndex('batchId', 'batchId');
            store.createIndex('isFavorite', 'isFavorite');
          };
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        await new Promise<void>((resolve, reject) => {
          const transaction = database.transaction('records', 'readwrite');
          for (const record of historyRecords)
            transaction.objectStore('records').put(record);
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error);
          transaction.onabort = () => reject(transaction.error);
        });
        database.close();
      },
      { favicon: `${siteOrigin}/favicon.svg`, now, day, siteOrigin }
    );
    await optionsPage.reload();
    await optionsPage.goto(
      `${extensionOrigin}/public/html/options.html?tab=history`
    );
    await expect(
      optionsPage.getByRole('heading', { name: 'History' })
    ).toBeVisible();
    await expect(
      optionsPage.getByText('Older favorite', { exact: true })
    ).toBeVisible();

    return {
      context,
      extensionOrigin,
      optionsPage,
      userDataDir,
      server,
      siteOrigin,
      pageErrors,
    };
  } catch (error) {
    if (launchedContext) await launchedContext.close();
    await closeTestServer(server);
    await removeTestProfile(userDataDir);
    throw error;
  }
}

async function closeTestServer(server: Server): Promise<void> {
  if (!server.listening) return;
  await new Promise<void>((resolve) => server.close(() => resolve()));
}

async function removeTestProfile(userDataDir: string): Promise<void> {
  const profilePath = resolvePath(userDataDir);
  const tempRoot = resolvePath(tmpdir());
  if (
    profilePath.startsWith(
      `${tempRoot}${process.platform === 'win32' ? '\\' : '/'}`
    ) &&
    basename(profilePath).startsWith('delayo-e2e-')
  ) {
    await rm(profilePath, { recursive: true, force: true });
  }
}

async function closeExtension(
  environment: E2EEnvironment | undefined
): Promise<void> {
  if (!environment) return;
  await environment.context.close();
  await closeTestServer(environment.server);
  await removeTestProfile(environment.userDataDir);
}

test('history UI filters, revives muted tabs, groups selections and respects retention', async () => {
  let environment: E2EEnvironment | undefined;
  try {
    environment = await launchExtension();
    const { context, optionsPage, extensionOrigin, siteOrigin, pageErrors } =
      environment;
    await mkdir(resolvePath('test-results'), { recursive: true });

    await expect(
      optionsPage.getByText('Pending article', { exact: true })
    ).toBeVisible();
    expect(pageErrors).toEqual([]);
    await optionsPage
      .getByRole('button', { name: 'Favorites', exact: true })
      .click();
    await expect(
      optionsPage.getByText('Older favorite', { exact: true })
    ).toBeVisible();
    await expect(
      optionsPage.getByText('Old regular tab', { exact: true })
    ).toHaveCount(0);
    await optionsPage.getByRole('button', { name: 'All', exact: true }).click();
    await optionsPage
      .getByPlaceholder('Search by title or URL')
      .fill('Old regular');
    await expect(
      optionsPage.getByText('Old regular tab', { exact: true })
    ).toBeVisible();
    await expect(
      optionsPage.getByText('Older favorite', { exact: true })
    ).toHaveCount(0);
    await optionsPage.getByPlaceholder('Search by title or URL').fill('');

    await optionsPage.screenshot({
      path: 'test-results/delayo-history-desktop.png',
      fullPage: true,
    });
    await optionsPage.setViewportSize({ width: 390, height: 844 });
    await optionsPage.screenshot({
      path: 'test-results/delayo-history-mobile.png',
      fullPage: true,
    });
    await optionsPage.setViewportSize({ width: 1280, height: 950 });
    const viewportOverflow = await optionsPage.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth
    );
    expect(viewportOverflow).toBe(false);

    const favoriteRow = optionsPage
      .locator('li')
      .filter({ hasText: 'Older favorite' });
    const singleOpen = context.waitForEvent('page');
    await favoriteRow.getByRole('button', { name: 'Open in new tab' }).click();
    const favoriteTab = await singleOpen;
    await favoriteTab.waitForURL(`${siteOrigin}/favorite`);
    await expect
      .poll(() =>
        optionsPage.evaluate(async (url) => {
          const matching = await chrome.tabs.query({ url });
          return matching[0]?.mutedInfo?.muted;
        }, `${siteOrigin}/favorite`)
      )
      .toBe(true);

    const installedPermissions = await optionsPage.evaluate(async () =>
      chrome.permissions.getAll()
    );
    expect(installedPermissions.permissions).toEqual(
      expect.arrayContaining([
        'storage',
        'tabs',
        'alarms',
        'notifications',
        'contextMenus',
      ])
    );
    expect(installedPermissions.permissions).not.toContain('tabGroups');
    expect(installedPermissions.permissions).not.toContain('scripting');

    await optionsPage.getByLabel('Select tab: Older favorite').check();
    await optionsPage.getByLabel('Select tab: Recent tab').check();
    await expect(
      optionsPage.getByPlaceholder('Chrome group name (optional)')
    ).toBeVisible();
    const groupedPages = context.waitForEvent('page');
    await optionsPage
      .getByRole('button', { name: 'Open selected (2)' })
      .click();
    await groupedPages;
    await expect
      .poll(() =>
        optionsPage.evaluate(async (origin) => {
          const tabs = await chrome.tabs.query({});
          const urls = new Set([`${origin}/favorite`, `${origin}/recent`]);
          const matching = tabs.filter((tab) => tab.url && urls.has(tab.url));
          const grouped = matching.filter((tab) => tab.groupId >= 0);
          return {
            groupedCount: grouped.length,
            uniqueGroupCount: new Set(grouped.map((tab) => tab.groupId)).size,
            tabs: matching.map(({ id, url, groupId, active }) => ({
              id,
              url,
              groupId,
              active,
            })),
          };
        }, siteOrigin)
      )
      .toMatchObject({ groupedCount: 2, uniqueGroupCount: 1 });

    await optionsPage.locator('#history-retention').selectOption('one-year');
    await expect(
      optionsPage.getByText('Old regular tab', { exact: true })
    ).toHaveCount(0);
    await expect(
      optionsPage.getByText('Older favorite', { exact: true })
    ).toBeVisible();

    optionsPage.once('dialog', (dialog) => void dialog.dismiss());
    await optionsPage.getByRole('button', { name: 'Clear history' }).click();
    await expect(
      optionsPage.getByText('Older favorite', { exact: true })
    ).toBeVisible();
    optionsPage.once('dialog', (dialog) => void dialog.accept());
    await optionsPage.getByRole('button', { name: 'Clear history' }).click();
    await expect(
      optionsPage.getByText('Older favorite', { exact: true })
    ).toHaveCount(0);
    await expect(
      optionsPage.getByText('Pending article', { exact: true })
    ).toBeVisible();
    expect(pageErrors).toEqual([]);

    expect(optionsPage.url().startsWith(`${extensionOrigin}/`)).toBe(true);
  } finally {
    await closeExtension(environment);
  }
});

test('favorites import rejects executable URLs and popup exposes the history shortcut', async () => {
  let environment: E2EEnvironment | undefined;
  try {
    environment = await launchExtension();
    const { context, optionsPage, extensionOrigin, siteOrigin, pageErrors } =
      environment;
    const backup = {
      schemaVersion: 1,
      exportedAt: now,
      favorites: [
        {
          id: 'imported-favorite',
          batchId: 'backup-batch',
          url: `${siteOrigin}/safe`,
          title: 'Imported safe favorite',
          favicon: `${siteOrigin}/favicon.svg`,
          createdAt: now - day,
          wakeTime: now - day,
          wokeAt: now - day,
          status: 'awakened',
          isFavorite: true,
        },
        {
          id: 'imported-executable',
          batchId: 'backup-batch',
          url: 'javascript:alert(document.domain)',
          title: 'Must not be imported',
          createdAt: now - day,
          wakeTime: now - day,
          wokeAt: now - day,
          status: 'awakened',
          isFavorite: true,
        },
        {
          id: 'imported-external-icon',
          batchId: 'backup-batch',
          url: `${siteOrigin}/external-icon`,
          title: 'Imported favorite without remote icon',
          favicon: 'https://tracker.invalid/pixel.png',
          createdAt: now - day,
          wakeTime: now - day,
          wokeAt: now - day,
          status: 'awakened',
          isFavorite: true,
        },
      ],
    };
    await optionsPage.locator('input[type="file"]').setInputFiles({
      name: 'favorites.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(backup)),
    });
    await expect(optionsPage.getByText('Imported 2 favorites.')).toBeVisible();
    await expect(
      optionsPage.getByText('Imported safe favorite', { exact: true })
    ).toBeVisible();
    await expect(
      optionsPage.getByText('Imported favorite without remote icon', {
        exact: true,
      })
    ).toBeVisible();
    await expect(
      optionsPage.getByText('Must not be imported', { exact: true })
    ).toHaveCount(0);
    await expect(
      optionsPage.locator('img[src="https://tracker.invalid/pixel.png"]')
    ).toHaveCount(0);

    const downloadPromise = optionsPage.waitForEvent('download');
    await optionsPage.getByRole('button', { name: 'Export favorites' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(
      /^delayo-favorites-\d{4}-\d{2}-\d{2}\.json$/
    );

    const popup = await context.newPage();
    await popup.goto(`${extensionOrigin}/public/html/popup.html`);
    await popup.getByRole('link', { name: 'Settings' }).click();
    await expect(
      popup.getByRole('checkbox', { name: 'Mute tabs when they wake up' })
    ).toBeChecked();
    await popup.getByRole('tab', { name: 'History' }).click();
    await expect(popup.locator('#popup-history-retention')).toBeVisible();
    await expect(
      popup.getByText('Imported safe favorite', { exact: true })
    ).toBeVisible();
    await popup.getByRole('link', { name: 'Back' }).click();
    await popup.getByRole('link', { name: 'Manage Delayed Tabs' }).click();
    const historyPagePromise = context.waitForEvent('page');
    await popup.getByRole('button', { name: 'History' }).click();
    const historyPage = await historyPagePromise;
    await historyPage.waitForURL(
      (url) =>
        url.pathname.endsWith('/public/html/options.html') &&
        url.searchParams.get('tab') === 'history'
    );
    await expect(
      historyPage.getByRole('heading', { name: 'History' })
    ).toBeVisible();
    expect(pageErrors).toEqual([]);
  } finally {
    await closeExtension(environment);
  }
});

test('light theme never flickers to dark across popup routes and options tabs when OS prefers dark', async () => {
  const environment = await launchExtension();
  try {
    const { context, extensionOrigin, optionsPage, siteOrigin, pageErrors } =
      environment;

    await optionsPage.emulateMedia({ colorScheme: 'dark' });
    await optionsPage.evaluate(async () => {
      await chrome.storage.local.set({
        onboardingCompleted: true,
        theme: 'light',
      });
      localStorage.setItem('theme', '"light"');
    });

    await context.addInitScript(() => {
      const targetWindow = window as unknown as {
        __delayoThemeEvents?: Array<{
          phase: string;
          theme: string | null;
          bg: string;
        }>;
      };
      targetWindow.__delayoThemeEvents = [];
      const record = (phase: string): void => {
        targetWindow.__delayoThemeEvents?.push({
          phase,
          theme: document.documentElement.getAttribute('data-theme'),
          bg: window.getComputedStyle(document.documentElement).backgroundColor,
        });
      };

      const observer = new MutationObserver(() => {
        record('mutation');
      });
      const attachElementObserver = (): void => {
        if (!document.documentElement) {
          return;
        }
        observer.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ['data-theme'],
        });
      };
      if (document.documentElement) {
        attachElementObserver();
      } else {
        const docObserver = new MutationObserver(() => {
          if (document.documentElement) {
            attachElementObserver();
            docObserver.disconnect();
          }
        });
        docObserver.observe(document, { childList: true });
      }
      document.addEventListener('DOMContentLoaded', () => record('dom'), {
        once: true,
      });
      window.requestAnimationFrame(() => record('raf'));
      window.addEventListener('load', () => record('load'), { once: true });
    });

    await optionsPage.reload();
    await expect(
      optionsPage.getByRole('heading', { name: 'Management' })
    ).toBeVisible();
    for (const buttonName of [
      /^History$/,
      /^Productivity Insights$/,
      /^Settings$/,
      /^Delayed/,
    ]) {
      await optionsPage.getByRole('button', { name: buttonName }).click();
    }

    const popup = await context.newPage();
    await popup.emulateMedia({ colorScheme: 'dark' });
    await popup.goto(`${extensionOrigin}/public/html/popup.html`);
    await expect(popup.getByRole('button', { name: /Turbo/ })).toBeVisible();

    await popup.getByRole('link', { name: 'Settings' }).click();
    await expect(popup.getByRole('tab', { name: 'History' })).toBeVisible();
    for (const tabName of [
      'History',
      'Statistics',
      'About & support',
      'General',
    ]) {
      await popup.getByRole('tab', { name: tabName }).click();
    }
    await popup.getByRole('link', { name: 'Back' }).click();

    await popup.getByRole('link', { name: /Custom date & time/i }).click();
    await expect(
      popup.getByRole('heading', { name: 'Custom Delay' })
    ).toBeVisible();
    await popup.getByRole('link', { name: 'Back' }).click();

    await popup.getByRole('link', { name: /Recurring/i }).click();
    await expect(
      popup.getByRole('heading', { name: 'Recurring Schedule' })
    ).toBeVisible();
    await popup.getByRole('link', { name: 'Back' }).click();

    await popup.getByRole('link', { name: /Manage Delayed Tabs/i }).click();
    await expect(
      popup.getByRole('heading', { name: 'Management' })
    ).toBeVisible();
    await popup.getByRole('link', { name: 'Back' }).click();

    const siteTab = await context.newPage();
    await siteTab.goto(siteOrigin);
    await optionsPage.bringToFront();

    for (const page of [optionsPage, popup]) {
      const events = await page.evaluate(() => {
        const typedWindow = window as unknown as {
          __delayoThemeEvents?: Array<{
            phase: string;
            theme: string | null;
            bg: string;
          }>;
        };
        return {
          events: typedWindow.__delayoThemeEvents ?? [],
          currentTheme: document.documentElement.getAttribute('data-theme'),
        };
      });
      expect(events.currentTheme).toBe('light');
      expect(events.events.length).toBeGreaterThan(0);
      expect(
        events.events.filter((entry) => entry.theme !== 'light')
      ).toEqual([]);
      expect(
        events.events
          .filter((entry) => entry.phase !== 'mutation')
          .filter((entry) => entry.bg !== 'rgb(246, 245, 240)')
      ).toEqual([]);
    }

    expect(pageErrors).toEqual([]);
  } finally {
    await closeExtension(environment);
  }
});

test('history pagination limits initial DOM and searches across all pages', async () => {
  const environment = await launchExtension();
  try {
    const { optionsPage, siteOrigin, pageErrors } = environment;

    await optionsPage.evaluate(async (origin) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = window.indexedDB.open('delayo-history', 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const tx = db.transaction('records', 'readwrite');
      const store = tx.objectStore('records');
      const baseTime = Date.parse('2026-12-17T12:00:00.000Z');
      for (let idx = 1; idx <= 61; idx += 1) {
        const ts = baseTime - idx * 60_000;
        store.put({
          id: `paged-${idx}`,
          batchId: 'paged-batch',
          url: `${origin}/paged/${idx}`,
          title: `Paged entry ${idx}`,
          createdAt: ts - 1_000,
          wakeTime: ts,
          wokeAt: ts,
          status: 'awakened',
          isFavorite: false,
        });
      }
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    }, siteOrigin);

    await optionsPage.reload();
    await optionsPage.getByRole('button', { name: 'History', exact: true }).click();

    await expect(optionsPage.getByText('Showing 50 of 65')).toBeVisible();
    await expect(optionsPage.getByText('Paged entry 61', { exact: true })).toHaveCount(0);

    await optionsPage
      .getByRole('button', { name: 'Show more (15 remaining)' })
      .click();
    await expect(
      optionsPage.getByText('Paged entry 61', { exact: true })
    ).toBeVisible();

    await optionsPage.getByPlaceholder('Search by title or URL').fill('Paged entry 61');
    await expect(
      optionsPage.getByText('Paged entry 61', { exact: true })
    ).toBeVisible();
    await expect(optionsPage.getByRole('button', { name: /Show more/ })).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  } finally {
    await closeExtension(environment);
  }
});
