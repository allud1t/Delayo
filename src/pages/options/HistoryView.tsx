import React, { ChangeEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import useHistorySettings from '@hooks/useHistorySettings';
import {
  DelayedTab,
  DeferredHistoryRecord,
  HistorySettings,
} from '@types';
import { formatDateTime } from '@utils/dateTime';
import { isRenderableFaviconUrl } from '@utils/presetFormatting';
import {
  getHistoryStorageWarning,
  setStorageValue,
  subscribeToStorageKey,
} from '@utils/extensionStorage';
import { requestOptionalTabGroupsPermission } from '@utils/extensionPermissions';
import {
  createDeferredHistoryRepository,
  DeferredHistoryRepository,
  HISTORY_STORAGE_WARNING_THRESHOLD,
  HistoryStorageLimitError,
  MAX_HISTORY_IMPORT_BYTES,
} from '@services/deferredHistory';
import {
  clearHistory,
  restoreHistoryTabs,
} from '@utils/delayedTabsRuntime';
import {
  ArrowUpRightIcon,
  ChevronDownIcon,
  DownloadIcon,
  GlobeIcon,
  SearchIcon,
  StarIcon,
  TrashIcon,
  UploadIcon,
} from '../../components/icons/DelayoIcons';
import ListPaginationFooter from '../../components/ListPaginationFooter';
import WakeAudioSettings from '../../components/WakeAudioSettings';

type HistoryFilter = 'all' | 'waiting' | 'awakened' | 'favorites';

interface HistoryViewProps {
  delayedTabs: DelayedTab[];
  onWakePending: (tabId: string) => Promise<void>;
  isPopup?: boolean;
}

interface HistoryRow {
  id: string;
  url: string;
  title?: string;
  favicon?: string;
  createdAt: number;
  wakeTime: number;
  wokeAt?: number;
  status: 'waiting' | 'awakened';
  isFavorite: boolean;
  searchText: string;
  record?: DeferredHistoryRecord;
}

const HISTORY_PAGE_SIZE = 50;

const repository: DeferredHistoryRepository = createDeferredHistoryRepository();

function prettyMegabytes(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(2);
}

function prettyUsage(bytes: number): string {
  return bytes < 100 * 1024
    ? `${(bytes / 1024).toFixed(1)} KB`
    : `${prettyMegabytes(bytes)} MB`;
}

function HistoryView({
  delayedTabs,
  onWakePending,
  isPopup = false,
}: HistoryViewProps): React.ReactElement {
  const { t, i18n } = useTranslation();
  const {
    settings,
    saving: settingsSaving,
    permissionDenied,
    refreshSettings,
    setMuteOnWake,
    setPauseMediaOnWake,
    setRetention,
  } = useHistorySettings();
  const [records, setRecords] = useState<DeferredHistoryRecord[]>([]);
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(HISTORY_PAGE_SIZE);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [groupName, setGroupName] = useState('');
  const [storageWarning, setStorageWarning] = useState(false);
  const [storageUsage, setStorageUsage] = useState({ usage: 0, quota: 0 });
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const idPrefix = isPopup ? 'popup-history' : 'history';
  const locale =
    i18n.language || document.documentElement.lang || navigator.language || 'en';

  const openFullHistory = (): void => {
    void chrome.tabs.create({
      url: chrome.runtime.getURL('public/html/options.html?tab=history'),
    });
  };

  const refresh = useCallback(async (): Promise<void> => {
    setLoading(true);
    try {
      const [nextRecords, warning, estimate] = await Promise.all([
        repository.list(),
        getHistoryStorageWarning(),
        repository.estimateStorage(),
        refreshSettings(),
      ]);
      setRecords(nextRecords.filter((record) => record.status === 'awakened'));
      const isNearLimit =
        estimate.quota > 0 &&
        estimate.usage / estimate.quota >= HISTORY_STORAGE_WARNING_THRESHOLD;
      setStorageWarning(warning || isNearLimit);
      if (!warning && isNearLimit) {
        await setStorageValue('historyStorageWarning', true);
      }
      setStorageUsage(estimate);
    } catch (error) {
      if (
        error instanceof HistoryStorageLimitError ||
        (error instanceof Error && error.name === 'QuotaExceededError')
      ) {
        await setStorageValue('historyStorageWarning', true);
        setStorageWarning(true);
      }
      setFeedback(t('history.importFailed'));
    } finally {
      setLoading(false);
    }
  }, [refreshSettings, t]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const unsubscribe = subscribeToStorageKey('historyStorageWarning', (value) => {
      setStorageWarning(value === true);
    });
    return unsubscribe;
  }, []);

  const rows = useMemo<HistoryRow[]>(() => {
    const waitingRows: HistoryRow[] = delayedTabs.map((tab) => ({
      id: tab.id,
      url: tab.url || '',
      title: tab.title,
      favicon: tab.favicon,
      createdAt: tab.createdAt,
      wakeTime: tab.wakeTime,
      status: 'waiting',
      isFavorite: false,
      searchText: `${tab.title || ''} ${tab.url || ''}`.toLocaleLowerCase(locale),
    }));
    const waitingIds = new Set(waitingRows.map((row) => row.id));
    const awakenedRows: HistoryRow[] = records
      .filter((record) => !waitingIds.has(record.id))
      .map((record) => ({
        id: record.id,
        url: record.url,
        title: record.title,
        favicon: record.favicon,
        createdAt: record.createdAt,
        wakeTime: record.wakeTime,
        wokeAt: record.wokeAt,
        status: 'awakened',
        isFavorite: record.isFavorite,
        searchText: `${record.title || ''} ${record.url}`.toLocaleLowerCase(locale),
        record,
      }));
    return [...waitingRows, ...awakenedRows].sort(
      (left, right) =>
        (right.wokeAt ?? right.wakeTime) - (left.wokeAt ?? left.wakeTime)
    );
  }, [delayedTabs, locale, records]);

  const visibleRows = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase(locale);
    return rows.filter((row) => {
      const matchesFilter =
        filter === 'all' ||
        (filter === 'waiting' && row.status === 'waiting') ||
        (filter === 'awakened' && row.status === 'awakened') ||
        (filter === 'favorites' && row.isFavorite);
      const matchesQuery =
        !normalizedQuery || row.searchText.includes(normalizedQuery);
      return matchesFilter && matchesQuery;
    });
  }, [filter, locale, query, rows]);

  const renderedRows = useMemo(
    () => visibleRows.slice(0, visibleCount),
    [visibleRows, visibleCount]
  );

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const toggleFavorite = async (record: DeferredHistoryRecord): Promise<void> => {
    setBusy(true);
    try {
      await repository.put({ ...record, isFavorite: !record.isFavorite });
      await refresh();
    } catch {
      setStorageWarning(true);
    } finally {
      setBusy(false);
    }
  };

  const updateRetention = async (
    retention: HistorySettings['retention']
  ): Promise<void> => {
    setBusy(true);
    try {
      await setRetention(retention);
      setFeedback('');
      await refresh();
    } catch (error) {
      if (
        error instanceof HistoryStorageLimitError ||
        (error instanceof Error && error.name === 'QuotaExceededError')
      ) {
        await setStorageValue('historyStorageWarning', true);
        setStorageWarning(true);
      }
      setFeedback(t('history.importFailed'));
    } finally {
      setBusy(false);
    }
  };

  const isBusy = busy || settingsSaving;

  const openRecord = async (ids: string[]): Promise<void> => {
    if (ids.length === 0) return;
    setBusy(true);
    setFeedback('');
    try {
      const requestedCustomGroupName =
        ids.length > 1 && groupName.trim().length > 0;
      const canNameGroup = requestedCustomGroupName
        ? await requestOptionalTabGroupsPermission()
        : false;
      const result = await restoreHistoryTabs(
        ids,
        canNameGroup ? groupName : ''
      );
      setSelectedIds([]);
      if (
        result.restoredHistoryCount !== undefined &&
        result.restoredHistoryCount < ids.length
      ) {
        setFeedback(t('history.importFailed'));
      } else if (requestedCustomGroupName && !canNameGroup) {
        setFeedback(t('history.tabGroupsPermissionDenied'));
      }
      await refresh();
    } catch {
      setFeedback(t('history.importFailed'));
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async (): Promise<void> => {
    const backup = await repository.exportFavorites();
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json',
    });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = `delayo-favorites-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
    setFeedback(t('history.exported'));
  };

  const handleImport = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (file.size > MAX_HISTORY_IMPORT_BYTES) {
      setFeedback(t('history.importFailed'));
      return;
    }
    setBusy(true);
    try {
      const imported = await repository.importFavorites(
        JSON.parse(await file.text())
      );
      setFeedback(t('history.imported', { count: imported }));
      await refresh();
    } catch (error) {
      if (
        error instanceof HistoryStorageLimitError ||
        (error instanceof Error && error.name === 'QuotaExceededError')
      ) {
        await setStorageValue('historyStorageWarning', true);
        setStorageWarning(true);
      }
      setFeedback(t('history.importFailed'));
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async (): Promise<void> => {
    if (!window.confirm(t('history.confirmClear'))) return;
    setBusy(true);
    try {
      await clearHistory();
      setSelectedIds([]);
      setFeedback(t('history.cleared'));
      await refresh();
    } catch {
      setFeedback(t('history.importFailed'));
    } finally {
      setBusy(false);
    }
  };

  const toggleSelection = (id: string): void => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  };

  const selectAllVisible = (): void => {
    const visibleAwakened = visibleRows
      .filter((row) => row.status === 'awakened')
      .map((row) => row.id);
    const visibleAwakenedSet = new Set(visibleAwakened);
    setSelectedIds((current) => {
      const currentSet = new Set(current);
      return visibleAwakened.every((id) => currentSet.has(id))
        ? current.filter((id) => !visibleAwakenedSet.has(id))
        : [...new Set([...current, ...visibleAwakened])].slice(0, 50);
    });
  };

  const removeRecord = async (record: DeferredHistoryRecord): Promise<void> => {
    setBusy(true);
    try {
      await repository.delete(record.id);
      const estimate = await repository.estimateStorage();
      await setStorageValue(
        'historyStorageWarning',
        estimate.quota > 0 &&
          estimate.usage / estimate.quota >= HISTORY_STORAGE_WARNING_THRESHOLD
      );
      await refresh();
    } catch {
      setFeedback(t('history.importFailed'));
    } finally {
      setBusy(false);
    }
  };

  const filterOptions: HistoryFilter[] = [
    'all',
    'waiting',
    'awakened',
    'favorites',
  ];

  const storagePercent =
    storageUsage.quota > 0
      ? Math.min(100, Math.round((storageUsage.usage / storageUsage.quota) * 100))
      : 0;
  const isStorageHigh =
    storageUsage.quota > 0 && storageUsage.usage / storageUsage.quota >= 0.8;

  const retentionField = (
    <div className={isPopup ? 'flex items-center justify-between gap-3' : ''}>
      <label
        htmlFor={`${idPrefix}-retention`}
        className={
          isPopup
            ? 'shrink-0 text-[13px] font-semibold text-[var(--dl-ink)]'
            : 'mb-1.5 block text-[13px] font-semibold text-[var(--dl-ink)]'
        }
      >
        {t('history.retention')}
      </label>
      <div className={`relative ${isPopup ? 'min-w-[200px] max-w-[260px] flex-1' : ''}`}>
        <select
          id={`${idPrefix}-retention`}
          className='dl-focus h-10 w-full cursor-pointer appearance-none rounded-xl border border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] pl-3.5 pr-9 text-[13px] font-semibold text-[var(--dl-ink)] transition-colors duration-150 hover:bg-[var(--dl-well)] disabled:opacity-50'
          value={settings.retention}
          disabled={isBusy}
          onChange={(event) =>
            void updateRetention(
              event.currentTarget.value as HistorySettings['retention']
            )
          }
        >
          <option value='one-year'>{t('history.oneYear')}</option>
          <option value='two-years'>{t('history.twoYears')}</option>
          <option value='until-cleared'>
            {t('history.untilCleared')}
          </option>
        </select>
        <span className='pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--dl-ink-muted)]'>
          <ChevronDownIcon size={14} />
        </span>
      </div>
    </div>
  );

  const wakeAudioControls = (
    <WakeAudioSettings
      muteOnWake={settings.muteOnWake !== false}
      pauseMediaOnWake={settings.pauseMediaOnWake}
      disabled={isBusy}
      permissionDenied={permissionDenied}
      muteInputId={`${idPrefix}-mute-on-wake`}
      pauseMediaInputId={`${idPrefix}-pause-media`}
      variant={isPopup ? 'card' : 'inline'}
      onMuteChange={setMuteOnWake}
      onPauseMediaChange={setPauseMediaOnWake}
    />
  );

  const storageProgress =
    storageUsage.quota > 0 ? (
      <div className={isPopup ? 'dl-card space-y-1.5 p-3.5' : 'space-y-1.5'}>
        <div className='flex items-center justify-between text-xs text-[var(--dl-ink-muted)]'>
          <span className='dl-tabular-mono'>
            {t('history.storageUsage', {
              used: prettyUsage(storageUsage.usage),
              limit: prettyMegabytes(storageUsage.quota),
            })}
          </span>
          <span className='dl-tabular-mono font-semibold text-[var(--dl-ink-secondary)]'>
            {storagePercent}%
          </span>
        </div>
        <div
          role='progressbar'
          aria-valuenow={storagePercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t('history.storageUsage', {
            used: prettyUsage(storageUsage.usage),
            limit: prettyMegabytes(storageUsage.quota),
          })}
          className='h-2 w-full overflow-hidden rounded-full border border-[var(--dl-border)] bg-[var(--dl-well)]'
        >
          <div
            className={`h-full rounded-full transition-all duration-200 ${
              isStorageHigh ? 'bg-[var(--dl-danger)]' : 'bg-[var(--dl-ember)]'
            }`}
            style={{ width: `${storagePercent}%` }}
          />
        </div>
      </div>
    ) : null;

  return (
    <section
      className={isPopup ? 'space-y-3' : 'space-y-4'}
      aria-labelledby={`${idPrefix}-title`}
    >
      {/* Header & Preferences Card */}
      <div className={`dl-card ${isPopup ? 'space-y-3 p-3.5' : 'space-y-4 p-5 sm:p-6'}`}>
        <div
          className={`flex items-start justify-between gap-3 border-b border-[var(--dl-border)] ${
            isPopup ? 'pb-2.5' : 'pb-3.5'
          }`}
        >
          <div className='min-w-0 space-y-1'>
            <h2
              id={`${idPrefix}-title`}
              className={`font-display font-bold text-[var(--dl-ink)] ${
                isPopup ? 'text-[17px]' : 'text-xl'
              }`}
            >
              {t('history.title')}
            </h2>
            {!isPopup && (
              <p className='max-w-3xl text-[13px] leading-relaxed text-[var(--dl-ink-secondary)]'>
                {t('history.description')}
              </p>
            )}
          </div>
          {isPopup && (
            <button
              type='button'
              className='dl-focus inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] px-3 text-xs font-semibold text-[var(--dl-ink)] transition-colors duration-150 hover:border-[var(--dl-ember)] hover:text-[var(--dl-ember-text)]'
              onClick={openFullHistory}
            >
              <span>{t('history.openFullPage')}</span>
              <ArrowUpRightIcon size={12} />
            </button>
          )}
        </div>

        {isPopup ? (
          retentionField
        ) : (
          <div className='grid gap-4 md:grid-cols-2'>
            {retentionField}
            <div className='flex items-end text-[13px] leading-relaxed text-[var(--dl-ink-secondary)]'>
              {t('history.retentionDescription')}
            </div>
          </div>
        )}

        {!isPopup && wakeAudioControls}

        {storageWarning && (
          <p
            role='alert'
            className='rounded-xl border border-[var(--dl-ember)]/40 bg-[var(--dl-ember-soft)] px-4 py-3 text-[13px] font-medium text-[var(--dl-ember-text)]'
          >
            {t('history.storageWarning')}
          </p>
        )}

        {!isPopup && storageProgress}
      </div>

      {/* Filters + Search Bar */}
      <div
        className={`dl-card flex flex-col gap-3 ${
          isPopup ? 'p-3.5' : 'p-4 sm:flex-row sm:items-center sm:justify-between'
        }`}
      >
        <div
          className='flex flex-wrap gap-1.5'
          role='group'
          aria-label={t('history.status')}
        >
          {filterOptions.map((option) => (
            <button
              key={option}
              type='button'
              className={`dl-focus inline-flex h-9 items-center rounded-full border px-3.5 text-[13px] font-semibold transition-colors duration-150 ${
                filter === option
                  ? 'border-[var(--dl-ember)] bg-[var(--dl-ember)] text-[var(--dl-ember-ink)]'
                  : 'border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] text-[var(--dl-ink-secondary)] hover:border-[var(--dl-border-strong)] hover:text-[var(--dl-ink)]'
              }`}
              aria-pressed={filter === option}
              onClick={() => {
                setFilter(option);
                setVisibleCount(HISTORY_PAGE_SIZE);
              }}
            >
              {t(`history.${option}`)}
            </button>
          ))}
        </div>

        <label className={`relative w-full ${isPopup ? '' : 'sm:max-w-sm'}`}>
          <span className='sr-only'>{t('history.search')}</span>
          <span className='pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dl-ink-muted)]'>
            <SearchIcon size={15} />
          </span>
          <input
            type='search'
            className='dl-focus h-9 w-full rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] pl-9 pr-3.5 text-[13px] text-[var(--dl-ink)] placeholder:text-[var(--dl-ink-muted)] transition-colors duration-150 focus:bg-[var(--dl-surface)]'
            placeholder={t('history.search')}
            value={query}
            onChange={(event) => {
              setQuery(event.currentTarget.value);
              setVisibleCount(HISTORY_PAGE_SIZE);
            }}
          />
        </label>
      </div>

      {/* Action Strip: Select All / Export / Import / Clear */}
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <button
          type='button'
          className='dl-focus inline-flex h-9 items-center rounded-full border border-[var(--dl-border)] bg-[var(--dl-surface)] px-3.5 text-[13px] font-medium text-[var(--dl-ink-secondary)] transition-colors duration-150 hover:border-[var(--dl-border-strong)] hover:text-[var(--dl-ink)]'
          onClick={selectAllVisible}
        >
          {t('history.selectAll')}
        </button>

        <div className='flex flex-wrap gap-2'>
          <button
            type='button'
            className='dl-focus inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] px-3.5 text-[13px] font-semibold text-[var(--dl-ink)] transition-colors duration-150 hover:bg-[var(--dl-well)] disabled:opacity-50'
            disabled={isBusy}
            onClick={() => void handleExport()}
          >
            <DownloadIcon size={14} />
            <span>{t('history.export')}</span>
          </button>

          {isPopup ? (
            <button
              type='button'
              className='dl-focus inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] px-3.5 text-[13px] font-semibold text-[var(--dl-ink)] transition-colors duration-150 hover:bg-[var(--dl-well)]'
              title={t('history.importFullPageHint')}
              onClick={openFullHistory}
            >
              <UploadIcon size={14} />
              <span>{t('history.import')}</span>
            </button>
          ) : (
            <label
              className={`dl-focus inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] px-3.5 text-[13px] font-semibold text-[var(--dl-ink)] transition-colors duration-150 hover:bg-[var(--dl-well)] ${
                isBusy ? 'pointer-events-none opacity-50' : ''
              }`}
            >
              <UploadIcon size={14} />
              <span>{t('history.import')}</span>
              <input
                type='file'
                accept='application/json,.json'
                className='sr-only'
                disabled={isBusy}
                onChange={(event) => void handleImport(event)}
              />
            </label>
          )}

          <button
            type='button'
            className='dl-focus inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--dl-danger)]/40 bg-[var(--dl-danger-soft)] px-3.5 text-[13px] font-semibold text-[var(--dl-danger)] transition-colors duration-150 hover:border-[var(--dl-danger)] disabled:opacity-50'
            disabled={isBusy}
            onClick={() => void handleClear()}
          >
            <TrashIcon size={14} />
            <span>{t('history.clear')}</span>
          </button>
        </div>
      </div>

      {/* Bulk Restore Group Bar */}
      {selectedIds.length > 0 && (
        <div className='grid gap-2.5 rounded-xl border border-[var(--dl-ember)]/40 bg-[var(--dl-ember-soft)] p-3.5 sm:grid-cols-[1fr_auto] sm:items-center'>
          <label className='relative min-w-0'>
            <span className='sr-only'>{t('history.groupName')}</span>
            <input
              className='dl-focus h-9 w-full rounded-lg border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] px-3 text-[13px] text-[var(--dl-ink)] placeholder:text-[var(--dl-ink-muted)]'
              value={groupName}
              maxLength={100}
              placeholder={t('history.groupName')}
              onChange={(event) => setGroupName(event.currentTarget.value)}
            />
          </label>
          <button
            type='button'
            className='dl-focus inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[var(--dl-ember)] px-4 text-[13px] font-semibold text-[var(--dl-ember-ink)] transition-colors duration-150 hover:bg-[var(--dl-ember-hover)] disabled:opacity-50'
            disabled={isBusy || selectedIds.length > 50}
            onClick={() => void openRecord(selectedIds.slice(0, 50))}
          >
            <span>{t('history.openSelected', { count: selectedIds.length })}</span>
            <ArrowUpRightIcon size={13} />
          </button>
        </div>
      )}

      {feedback && (
        <p
          role='status'
          className='rounded-xl border border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] px-4 py-3 text-[13px] font-medium text-[var(--dl-ink)]'
        >
          {feedback}
        </p>
      )}

      {loading ? (
        <div className='dl-card space-y-3 p-6' aria-live='polite'>
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className='h-14 animate-pulse rounded-xl bg-[var(--dl-well)]'
            />
          ))}
        </div>
      ) : visibleRows.length === 0 ? (
        <div className='dl-card border-dashed px-6 py-12 text-center'>
          <p className='text-sm font-semibold text-[var(--dl-ink-secondary)]'>
            {t('history.empty')}
          </p>
        </div>
      ) : (
        <div className='dl-card overflow-hidden'>
          <ul className='divide-y divide-[var(--dl-border)]'>
            {renderedRows.map((row) => {
              const date = formatDateTime(
                row.status === 'waiting'
                  ? row.wakeTime
                  : row.wokeAt || row.wakeTime,
                locale
              );
              const selected = selectedIdSet.has(row.id);

              return (
                <li
                  key={`${row.status}-${row.id}`}
                  className={`flex flex-col gap-3 p-4 transition-colors duration-150 sm:flex-row sm:items-center ${
                    selected
                      ? 'bg-[var(--dl-ember-soft)]'
                      : 'hover:bg-[var(--dl-surface-elevated)]'
                  }`}
                >
                  <div className='flex min-w-0 flex-1 items-center gap-3'>
                    {row.status === 'awakened' && (
                      <input
                        type='checkbox'
                        className='dl-focus h-[18px] w-[18px] shrink-0 cursor-pointer rounded border-[var(--dl-border-strong)] accent-[var(--dl-ember)]'
                        aria-label={`${t('history.select')}: ${row.title || row.url}`}
                        checked={selected}
                        onChange={() => toggleSelection(row.id)}
                      />
                    )}

                    <div className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--dl-border)] bg-[var(--dl-well)]'>
                      {isRenderableFaviconUrl(row.favicon) ? (
                        <img
                          src={row.favicon}
                          alt=''
                          width={18}
                          height={18}
                          loading='lazy'
                          referrerPolicy='no-referrer'
                          className='h-[18px] w-[18px] rounded-[2px] object-contain'
                          onError={(event) => {
                            event.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <GlobeIcon
                          size={15}
                          className='text-[var(--dl-ink-muted)]'
                        />
                      )}
                    </div>

                    <div className='min-w-0 flex-1'>
                      <p
                        className='truncate text-sm font-semibold text-[var(--dl-ink)]'
                        title={row.title || row.url}
                      >
                        {row.title || row.url}
                      </p>
                      <p
                        className='truncate text-xs text-[var(--dl-ink-muted)]'
                        title={row.url}
                      >
                        {row.url}
                      </p>
                      <p className='mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[var(--dl-ink-secondary)]'>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            row.status === 'waiting'
                              ? 'border border-[var(--dl-ember)]/30 bg-[var(--dl-ember-soft)] text-[var(--dl-ember-text)]'
                              : 'border border-[var(--dl-success)]/30 bg-[var(--dl-success-soft)] text-[var(--dl-success)]'
                          }`}
                        >
                          {t(`history.${row.status}`)}
                        </span>
                        <span className='dl-tabular-mono'>
                          {row.status === 'waiting'
                            ? t('history.waitingUntil', { date })
                            : t('history.awakenedAt', { date })}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className='flex shrink-0 items-center justify-end gap-1.5 pl-9 sm:pl-0'>
                    {row.record ? (
                      <>
                        <button
                          type='button'
                          className={`dl-focus inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors duration-150 ${
                            row.isFavorite
                              ? 'border-[var(--dl-ember)] bg-[var(--dl-ember-soft)] text-[var(--dl-ember-text)]'
                              : 'border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] text-[var(--dl-ink-muted)] hover:border-[var(--dl-border-strong)] hover:text-[var(--dl-ink)]'
                          }`}
                          aria-label={t(
                            row.isFavorite
                              ? 'history.unfavorite'
                              : 'history.favorite'
                          )}
                          title={t(
                            row.isFavorite
                              ? 'history.unfavorite'
                              : 'history.favorite'
                          )}
                          disabled={isBusy}
                          onClick={() => void toggleFavorite(row.record!)}
                        >
                          <StarIcon size={15} filled={row.isFavorite} />
                        </button>
                        <button
                          type='button'
                          className='dl-focus inline-flex h-9 items-center gap-1 rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] px-3.5 text-[13px] font-semibold text-[var(--dl-ink)] transition-colors duration-150 hover:border-[var(--dl-ember)] hover:bg-[var(--dl-ember)] hover:text-[var(--dl-ember-ink)] disabled:opacity-50'
                          disabled={isBusy}
                          onClick={() => void openRecord([row.id])}
                        >
                          <span>{t('history.open')}</span>
                          <ArrowUpRightIcon size={12} />
                        </button>
                        <button
                          type='button'
                          className='dl-focus inline-flex h-9 items-center gap-1 rounded-full border border-[var(--dl-border)] bg-transparent px-3.5 text-[13px] font-medium text-[var(--dl-ink-secondary)] transition-colors duration-150 hover:border-[var(--dl-danger)]/40 hover:bg-[var(--dl-danger-soft)] hover:text-[var(--dl-danger)] disabled:opacity-50'
                          aria-label={t('common.delete')}
                          disabled={isBusy}
                          onClick={() => void removeRecord(row.record!)}
                        >
                          <TrashIcon size={13} />
                          <span>{t('common.delete')}</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type='button'
                        className='dl-focus inline-flex h-9 items-center gap-1 rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] px-3.5 text-[13px] font-semibold text-[var(--dl-ink)] transition-colors duration-150 hover:border-[var(--dl-ember)] hover:bg-[var(--dl-ember)] hover:text-[var(--dl-ember-ink)] disabled:opacity-50'
                        disabled={isBusy}
                        onClick={() => void onWakePending(row.id)}
                      >
                        <span>{t('manageTabs.wakeUp')}</span>
                        <ArrowUpRightIcon size={12} />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <ListPaginationFooter
            shown={renderedRows.length}
            total={visibleRows.length}
            pageSize={HISTORY_PAGE_SIZE}
            onShowMore={() =>
              setVisibleCount((current) => current + HISTORY_PAGE_SIZE)
            }
          />
        </div>
      )}

      {isPopup && (
        <>
          {wakeAudioControls}
          {storageProgress}
        </>
      )}
    </section>
  );
}

export default HistoryView;
