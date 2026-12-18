import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import useDelayedTabs from '@hooks/useDelayedTabs';
import useIsDesktopViewport from '@hooks/useIsDesktopViewport';
import { formatDateTime, formatTimeLeft } from '@utils/dateTime';
import {
  extractTabDomain,
  formatCompactCount,
  isRenderableFaviconUrl,
} from '@utils/presetFormatting';
import { PROJECT_LINKS } from '../../utils/projectLinks';
import useTheme from '@utils/useTheme';
import DonationButton from '../../components/DonationButton';
import {
  ArrowUpRightIcon,
  CheckIcon,
  DelayoMark,
  EmptyQueueIllustration,
  GlobeIcon,
  MoonIcon,
  RepeatIcon,
  SunIcon,
  TrashIcon,
} from '../../components/icons/DelayoIcons';
import LanguageSelector from '../../components/LanguageSelector';
import ListPaginationFooter from '../../components/ListPaginationFooter';
import ProductivityStats from '../../components/ProductivityStats';
import '../../i18n';

import DelaySettingsComponent from './DelaySettings';
import HistoryView from './HistoryView';
import './options.css';

const OPTIONS_QUEUE_PAGE_SIZE = 100;

function Options(): React.ReactElement {
  const { delayedTabs, loading, refresh, removeDelayedTabs, wakeDelayedTabs } =
    useDelayedTabs();
  const isDesktop = useIsDesktopViewport();
  const [visibleDelayedCount, setVisibleDelayedCount] = useState(
    OPTIONS_QUEUE_PAGE_SIZE
  );
  const [activeTab, setActiveTab] = useState<
    'tabs' | 'settings' | 'stats' | 'history'
  >(() => {
    const requestedTab = new URLSearchParams(window.location.search).get('tab');
    return requestedTab === 'history' ? 'history' : 'tabs';
  });
  const [selectedTabs, setSelectedTabs] = useState<string[]>([]);
  const [failedFavicons, setFailedFavicons] = useState<Record<string, boolean>>(
    {}
  );
  const { theme, toggleTheme } = useTheme();
  const { t, i18n } = useTranslation();

  const locale =
    i18n.language || document.documentElement.lang || navigator.language || 'en';
  const timeLeftLabels = useMemo(
    () => ({
      day: t('manageTabs.timeUnits.day'),
      hour: t('manageTabs.timeUnits.hour'),
      minute: t('manageTabs.timeUnits.minute'),
      now: t('manageTabs.now'),
    }),
    [t]
  );

  const wakeTabNow = async (tabId: string): Promise<void> => {
    await wakeDelayedTabs([tabId]);
    setSelectedTabs((current) => current.filter((id) => id !== tabId));
  };

  const removeTab = async (tabId: string): Promise<void> => {
    await removeDelayedTabs([tabId]);
    setSelectedTabs((current) => current.filter((id) => id !== tabId));
  };

  const wakeSelectedTabs = async (): Promise<void> => {
    await wakeDelayedTabs(selectedTabs);
    setSelectedTabs([]);
  };

  const toggleTabSelection = (tabId: string): void => {
    setSelectedTabs((current) =>
      current.includes(tabId)
        ? current.filter((id) => id !== tabId)
        : [...current, tabId]
    );
  };

  const recurringCount = useMemo(
    () => delayedTabs.filter((tab) => tab.isRecurring).length,
    [delayedTabs]
  );

  const nextWakeCountdown = useMemo(() => {
    if (delayedTabs.length === 0) {
      return '—';
    }
    return formatTimeLeft(delayedTabs[0].wakeTime, timeLeftLabels);
  }, [delayedTabs, timeLeftLabels]);

  const allSelected =
    delayedTabs.length > 0 && selectedTabs.length === delayedTabs.length;

  const selectedTabSet = useMemo(() => new Set(selectedTabs), [selectedTabs]);
  const visibleDelayedTabs = useMemo(
    () => delayedTabs.slice(0, visibleDelayedCount),
    [delayedTabs, visibleDelayedCount]
  );

  const renderLoading = (): React.ReactElement => (
    <div className='dl-card space-y-3 p-6'>
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={idx}
          className='h-14 animate-pulse rounded-xl bg-[var(--dl-well)]'
        />
      ))}
    </div>
  );

  const renderEmptyState = (): React.ReactElement => (
    <div className='dl-card flex flex-col items-center px-6 py-14 text-center'>
      <EmptyQueueIllustration className='mb-5' />
      <h2 className='font-display text-lg font-bold text-[var(--dl-ink)]'>
        {t('manageTabs.noTabs')}
      </h2>
      <p className='mt-1.5 max-w-md text-sm leading-relaxed text-[var(--dl-ink-secondary)]'>
        {t('manageTabs.noDelayedTabs')}
      </p>
    </div>
  );

  const renderTabsTable = (): React.ReactElement => (
    <div className='space-y-4'>
      {/* Queue Metrics Strip */}
      <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
        <div className='dl-card p-4'>
          <div className='text-xs font-medium text-[var(--dl-ink-muted)]'>
            {t('manageTabs.tabsDelayed')}
          </div>
          <div className='dl-tabular-mono mt-1 text-2xl font-bold tracking-tight text-[var(--dl-ember-text)]'>
            {delayedTabs.length}
          </div>
        </div>
        <div className='dl-card p-4'>
          <div className='text-xs font-medium text-[var(--dl-ink-muted)]'>
            {t('manageTabs.timeLeft')}
          </div>
          <div className='dl-tabular-mono mt-1 text-2xl font-bold tracking-tight text-[var(--dl-ink)]'>
            {nextWakeCountdown}
          </div>
        </div>
        <div className='dl-card p-4'>
          <div className='text-xs font-medium text-[var(--dl-ink-muted)]'>
            {t('popup.delayOptions.recurring')}
          </div>
          <div className='dl-tabular-mono mt-1 text-2xl font-bold tracking-tight text-[var(--dl-ink)]'>
            {recurringCount}
          </div>
        </div>
      </div>

      {/* Table Surface */}
      <div className='dl-card overflow-hidden'>
        {!isDesktop ? (
          /* Mobile Card Queue (<640px) */
          <div className='divide-y divide-[var(--dl-border)]'>
            {visibleDelayedTabs.map((tab) => {
              const isSelected = selectedTabSet.has(tab.id);
            const domain = extractTabDomain(tab.url);
            const showFavicon =
              isRenderableFaviconUrl(tab.favicon) && !failedFavicons[tab.id];

            return (
              <div
                key={`mobile-${tab.id}`}
                className={`p-4 transition-colors ${
                  isSelected ? 'bg-[var(--dl-ember-soft)]' : ''
                }`}
              >
                <div className='flex items-start gap-3'>
                  <label className='relative mt-0.5 inline-flex cursor-pointer items-center'>
                    <span className='sr-only'>
                      {t('manageTabs.toggleSelection')}
                    </span>
                    <input
                      type='checkbox'
                      className='sr-only'
                      aria-label={t('manageTabs.toggleSelection')}
                      checked={isSelected}
                      onChange={() => toggleTabSelection(tab.id)}
                    />
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded border transition-colors ${
                        isSelected
                          ? 'border-[var(--dl-ember)] bg-[var(--dl-ember)] text-[var(--dl-ember-ink)]'
                          : 'border-[var(--dl-border-strong)] bg-[var(--dl-surface)] text-transparent'
                      }`}
                    >
                      <CheckIcon size={12} />
                    </span>
                  </label>

                  <div className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--dl-border)] bg-[var(--dl-well)]'>
                    {showFavicon ? (
                      <img
                        src={tab.favicon}
                        alt={t('common.faviconAlt')}
                        width={16}
                        height={16}
                        className='h-4 w-4 rounded-[2px] object-contain'
                        onError={() =>
                          setFailedFavicons((prev) => ({
                            ...prev,
                            [tab.id]: true,
                          }))
                        }
                      />
                    ) : (
                      <GlobeIcon
                        size={14}
                        className='text-[var(--dl-ink-muted)]'
                      />
                    )}
                  </div>

                  <div className='min-w-0 flex-1'>
                    <div className='flex items-center gap-1.5'>
                      <span className='truncate text-sm font-semibold text-[var(--dl-ink)]'>
                        {tab.title || tab.url || t('manageTabs.unknownTab')}
                      </span>
                      {tab.isRecurring && (
                        <span
                          className='inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--dl-ember-soft)] text-[var(--dl-ember-text)]'
                          title={t('popup.delayOptions.recurring')}
                        >
                          <RepeatIcon size={11} />
                        </span>
                      )}
                    </div>
                    {domain && (
                      <div className='truncate text-xs text-[var(--dl-ink-muted)]'>
                        {domain}
                      </div>
                    )}
                    <div className='mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--dl-ink-secondary)]'>
                      <span className='dl-tabular-mono'>
                        {formatDateTime(tab.wakeTime, locale)}
                      </span>
                      <span className='dl-tabular-mono rounded-full border border-[var(--dl-border)] bg-[var(--dl-well)] px-2 py-0.5 text-[11px] font-semibold text-[var(--dl-ink)]'>
                        {formatTimeLeft(tab.wakeTime, timeLeftLabels)}
                      </span>
                    </div>
                    <div className='mt-3 flex items-center gap-2'>
                      <button
                        type='button'
                        className='dl-focus inline-flex h-9 items-center gap-1 rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] px-3.5 text-[13px] font-semibold text-[var(--dl-ink)] transition-colors hover:border-[var(--dl-ember)] hover:bg-[var(--dl-ember)] hover:text-[var(--dl-ember-ink)]'
                        onClick={() => void wakeTabNow(tab.id)}
                      >
                        <span>{t('manageTabs.wakeUp')}</span>
                        <ArrowUpRightIcon size={13} />
                      </button>
                      <button
                        type='button'
                        className='dl-focus inline-flex h-9 items-center gap-1 rounded-full border border-[var(--dl-border)] bg-transparent px-3.5 text-[13px] font-medium text-[var(--dl-ink-secondary)] transition-colors hover:border-[var(--dl-danger)]/40 hover:bg-[var(--dl-danger-soft)] hover:text-[var(--dl-danger)]'
                        onClick={() => void removeTab(tab.id)}
                      >
                        <TrashIcon size={14} />
                        <span>{t('common.delete')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        ) : (
          /* Desktop Table Queue (>=640px) */
          <div className='w-full overflow-x-auto'>
            <table className='w-full border-collapse text-left'>
              <thead>
                <tr className='border-b border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] text-xs font-semibold uppercase tracking-wider text-[var(--dl-ink-muted)]'>
                  <th className='w-10 px-3.5 py-3'>
                    <label className='relative inline-flex cursor-pointer items-center'>
                      <span className='sr-only'>{t('manageTabs.selectAll')}</span>
                      <input
                        type='checkbox'
                        className='sr-only'
                        checked={allSelected}
                        onChange={() =>
                          setSelectedTabs(
                            allSelected ? [] : delayedTabs.map((tab) => tab.id)
                          )
                        }
                      />
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded border transition-colors ${
                          allSelected
                            ? 'border-[var(--dl-ember)] bg-[var(--dl-ember)] text-[var(--dl-ember-ink)]'
                            : 'border-[var(--dl-border-strong)] bg-[var(--dl-surface)] text-transparent'
                        }`}
                      >
                        <CheckIcon size={12} />
                      </span>
                    </label>
                  </th>
                  <th className='px-3 py-3'>{t('common.tabs')}</th>
                  <th className='whitespace-nowrap px-3 py-3'>
                    {t('manageTabs.delayedUntil')}
                  </th>
                  <th className='whitespace-nowrap px-3 py-3'>
                    {t('manageTabs.timeLeft')}
                  </th>
                  <th className='whitespace-nowrap pl-3 pr-4 py-3 text-right'>
                    {t('manageTabs.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className='divide-y divide-[var(--dl-border)]'>
                {visibleDelayedTabs.map((tab) => {
                  const isSelected = selectedTabSet.has(tab.id);
                const domain = extractTabDomain(tab.url);
                const showFavicon =
                  isRenderableFaviconUrl(tab.favicon) && !failedFavicons[tab.id];

                return (
                  <tr
                    key={tab.id}
                    className={`transition-colors ${
                      isSelected
                        ? 'bg-[var(--dl-ember-soft)]'
                        : 'hover:bg-[var(--dl-surface-elevated)]'
                    }`}
                  >
                    <td className='px-3.5 py-3.5'>
                      <label className='relative inline-flex cursor-pointer items-center'>
                        <span className='sr-only'>
                          {t('manageTabs.toggleSelection')}
                        </span>
                        <input
                          type='checkbox'
                          className='sr-only'
                          aria-label={t('manageTabs.toggleSelection')}
                          checked={isSelected}
                          onChange={() => toggleTabSelection(tab.id)}
                        />
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded border transition-colors ${
                            isSelected
                              ? 'border-[var(--dl-ember)] bg-[var(--dl-ember)] text-[var(--dl-ember-ink)]'
                              : 'border-[var(--dl-border-strong)] bg-[var(--dl-surface)] text-transparent'
                          }`}
                        >
                          <CheckIcon size={12} />
                        </span>
                      </label>
                    </td>

                    <td className='px-3 py-3.5'>
                      <div className='flex items-center gap-3'>
                        <div className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--dl-border)] bg-[var(--dl-well)]'>
                          {showFavicon ? (
                            <img
                              src={tab.favicon}
                              alt={t('common.faviconAlt')}
                              width={16}
                              height={16}
                              className='h-4 w-4 rounded-[2px] object-contain'
                              onError={() =>
                                setFailedFavicons((prev) => ({
                                  ...prev,
                                  [tab.id]: true,
                                }))
                              }
                            />
                          ) : (
                            <GlobeIcon
                              size={14}
                              className='text-[var(--dl-ink-muted)]'
                            />
                          )}
                        </div>
                        <div className='min-w-0 max-w-[200px] lg:max-w-[280px]'>
                          <div className='flex items-center gap-1.5'>
                            <span
                              className='truncate text-sm font-medium text-[var(--dl-ink)]'
                              title={tab.title || tab.url}
                            >
                              {tab.title || tab.url || t('manageTabs.unknownTab')}
                            </span>
                            {tab.isRecurring && (
                              <span
                                className='inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--dl-ember-soft)] text-[var(--dl-ember-text)]'
                                title={t('popup.delayOptions.recurring')}
                              >
                                <RepeatIcon size={11} />
                              </span>
                            )}
                          </div>
                          {domain && (
                            <div className='truncate text-xs text-[var(--dl-ink-muted)]'>
                              {domain}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className='dl-tabular-mono whitespace-nowrap px-3 py-3.5 text-[13px] text-[var(--dl-ink-secondary)]'>
                      {formatDateTime(tab.wakeTime, locale)}
                    </td>

                    <td className='px-3 py-3.5'>
                      <span className='dl-tabular-mono inline-flex whitespace-nowrap items-center rounded-full border border-[var(--dl-border)] bg-[var(--dl-well)] px-2.5 py-0.5 text-xs font-semibold text-[var(--dl-ink)]'>
                        {formatTimeLeft(tab.wakeTime, timeLeftLabels)}
                      </span>
                    </td>

                    <td className='pl-3 pr-4 py-3.5'>
                      <div className='flex items-center justify-end gap-1.5'>
                        <button
                          type='button'
                          className='dl-focus inline-flex h-9 shrink-0 whitespace-nowrap items-center gap-1 rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] px-3.5 text-[13px] font-semibold text-[var(--dl-ink)] transition-colors hover:border-[var(--dl-ember)] hover:bg-[var(--dl-ember)] hover:text-[var(--dl-ember-ink)]'
                          onClick={() => void wakeTabNow(tab.id)}
                        >
                          <span>{t('manageTabs.wakeUp')}</span>
                          <ArrowUpRightIcon size={13} />
                        </button>
                        <button
                          type='button'
                          className='dl-focus inline-flex h-9 shrink-0 whitespace-nowrap items-center gap-1 rounded-full border border-[var(--dl-border)] bg-transparent px-3.5 text-[13px] font-medium text-[var(--dl-ink-secondary)] transition-colors hover:border-[var(--dl-danger)]/40 hover:bg-[var(--dl-danger-soft)] hover:text-[var(--dl-danger)]'
                          onClick={() => void removeTab(tab.id)}
                        >
                          <TrashIcon size={14} />
                          <span>{t('common.delete')}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}

        <ListPaginationFooter
          shown={visibleDelayedTabs.length}
          total={delayedTabs.length}
          pageSize={OPTIONS_QUEUE_PAGE_SIZE}
          onShowMore={() =>
            setVisibleDelayedCount(
              (current) => current + OPTIONS_QUEUE_PAGE_SIZE
            )
          }
        />

        {selectedTabs.length > 0 && (
          <div className='flex items-center justify-between gap-3 border-t border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] px-4 py-3'>
            <span className='dl-tabular-mono text-xs font-medium text-[var(--dl-ink-secondary)]'>
              {selectedTabs.length}{' '}
              {selectedTabs.length === 1
                ? t('common.tabs.singular')
                : t('common.tabs')}
            </span>
            <button
              type='button'
              className='dl-focus inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--dl-ember)] px-4 text-xs font-semibold text-[var(--dl-ember-ink)] transition-colors hover:bg-[var(--dl-ember-hover)]'
              onClick={() => void wakeSelectedTabs()}
            >
              <span>
                {t('manageTabs.actionsWakeNow', {
                  count: selectedTabs.length,
                  label:
                    selectedTabs.length === 1
                      ? t('common.tabs.singular')
                      : t('common.tabs'),
                })}
              </span>
              <ArrowUpRightIcon size={13} />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  let content: React.ReactElement;

  if (loading) {
    content = renderLoading();
  } else if (delayedTabs.length === 0) {
    content = renderEmptyState();
  } else {
    content = renderTabsTable();
  }

  return (
    <div className='min-h-screen bg-[var(--dl-bg)] text-[var(--dl-ink)]'>
      <div className='options-shell px-4 py-6 sm:px-8 sm:py-8'>
        {/* Top Workspace Header */}
        <header className='mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--dl-border)] pb-5'>
          <div className='flex items-center gap-3'>
            <DelayoMark size={36} className='shrink-0' />
            <div>
              <div className='flex items-center gap-2'>
                <span className='font-display text-lg font-bold tracking-tight text-[var(--dl-ink)]'>
                  {t('popup.title')}
                </span>
                <span className='text-[var(--dl-border-strong)]'>/</span>
                <h1 className='text-sm font-medium text-[var(--dl-ink-secondary)]'>
                  {t('manageTabs.title')}
                </h1>
              </div>
            </div>
          </div>

          <div className='flex flex-wrap items-center gap-2.5'>
            <div className='w-40'>
              <LanguageSelector className='max-w-none' />
            </div>
            <DonationButton isCompact={true} />
            <button
              type='button'
              className='dl-icon-btn dl-focus h-9 w-9'
              onClick={toggleTheme}
              aria-label={t('common.theme.toggle', {
                theme:
                  theme === 'light'
                    ? t('common.theme.dark')
                    : t('common.theme.light'),
              })}
              title={t('common.theme.toggle', {
                theme:
                  theme === 'light'
                    ? t('common.theme.dark')
                    : t('common.theme.light'),
              })}
            >
              {theme === 'light' ? (
                <MoonIcon size={15} />
              ) : (
                <SunIcon size={16} />
              )}
            </button>
          </div>
        </header>

        {/* Segmented Pill Navigation */}
        <nav
          aria-label={t('manageTabs.title')}
          className='mb-6 inline-flex max-w-full flex-wrap gap-1 rounded-2xl border border-[var(--dl-border)] bg-[var(--dl-well)] p-1 sm:rounded-full'
        >
          <button
            type='button'
            className={`dl-focus inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold transition-colors duration-150 ${
              activeTab === 'tabs'
                ? 'border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] text-[var(--dl-ink)] shadow-sm'
                : 'border border-transparent text-[var(--dl-ink-secondary)] hover:text-[var(--dl-ink)]'
            }`}
            onClick={() => setActiveTab('tabs')}
          >
            <span>{t('manageTabs.tabsDelayed')}</span>
            {delayedTabs.length > 0 && (
              <span
                className='dl-tabular-mono shrink-0 whitespace-nowrap rounded-full bg-[var(--dl-ember-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--dl-ember-text)]'
                title={delayedTabs.length > 999 ? String(delayedTabs.length) : undefined}
              >
                {formatCompactCount(delayedTabs.length)}
              </span>
            )}
          </button>

          <button
            type='button'
            className={`dl-focus inline-flex h-10 items-center rounded-full px-4 text-[13px] font-semibold transition-colors duration-150 ${
              activeTab === 'stats'
                ? 'border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] text-[var(--dl-ink)] shadow-sm'
                : 'border border-transparent text-[var(--dl-ink-secondary)] hover:text-[var(--dl-ink)]'
            }`}
            onClick={() => setActiveTab('stats')}
          >
            {t('stats.title')}
          </button>

          <button
            type='button'
            className={`dl-focus inline-flex h-10 items-center rounded-full px-4 text-[13px] font-semibold transition-colors duration-150 ${
              activeTab === 'settings'
                ? 'border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] text-[var(--dl-ink)] shadow-sm'
                : 'border border-transparent text-[var(--dl-ink-secondary)] hover:text-[var(--dl-ink)]'
            }`}
            onClick={() => setActiveTab('settings')}
          >
            {t('common.settings')}
          </button>

          <button
            type='button'
            className={`dl-focus inline-flex h-10 items-center rounded-full px-4 text-[13px] font-semibold transition-colors duration-150 ${
              activeTab === 'history'
                ? 'border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] text-[var(--dl-ink)] shadow-sm'
                : 'border border-transparent text-[var(--dl-ink-secondary)] hover:text-[var(--dl-ink)]'
            }`}
            onClick={() => setActiveTab('history')}
          >
            {t('history.title')}
          </button>
        </nav>

        {/* Workspace Content */}
        <main className='dl-view-enter'>
          {activeTab === 'history' ? (
            <HistoryView
              delayedTabs={delayedTabs}
              onWakePending={async (tabId) => {
                await wakeDelayedTabs([tabId]);
                await refresh();
              }}
            />
          ) : activeTab === 'tabs' ? (
            content
          ) : activeTab === 'settings' ? (
            <DelaySettingsComponent isPopup={false} />
          ) : (
            <ProductivityStats />
          )}
        </main>

        {/* Footer */}
        <footer className='mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--dl-border)] pt-6 text-xs text-[var(--dl-ink-muted)]'>
          <div className='flex items-center gap-2'>
            <DelayoMark size={24} />
            <span className='font-medium text-[var(--dl-ink-secondary)]'>
              {t('popup.title')}
            </span>
          </div>

          <div className='flex flex-wrap items-center gap-4'>
            <a
              href={PROJECT_LINKS.repository}
              target='_blank'
              rel='noopener noreferrer'
              className='dl-focus inline-flex items-center gap-1 text-[var(--dl-ink-secondary)] transition-colors hover:text-[var(--dl-ember-text)]'
            >
              <span>{t('options.links.repository')}</span>
              <ArrowUpRightIcon size={12} />
            </a>
            <a
              href={PROJECT_LINKS.features}
              target='_blank'
              rel='noopener noreferrer'
              className='dl-focus inline-flex items-center gap-1 text-[var(--dl-ink-secondary)] transition-colors hover:text-[var(--dl-ember-text)]'
            >
              <span>{t('options.links.features')}</span>
              <ArrowUpRightIcon size={12} />
            </a>
            <a
              href={PROJECT_LINKS.issues}
              target='_blank'
              rel='noopener noreferrer'
              className='dl-focus inline-flex items-center gap-1 text-[var(--dl-ink-secondary)] transition-colors hover:text-[var(--dl-ember-text)]'
            >
              <span>{t('options.links.issues')}</span>
              <ArrowUpRightIcon size={12} />
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default Options;
