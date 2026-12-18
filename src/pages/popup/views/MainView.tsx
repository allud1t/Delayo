import React, { useCallback, useMemo } from 'react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import useDelayedTabs from '@hooks/useDelayedTabs';
import useDelaySettings from '@hooks/useDelaySettings';
import useTabSelection from '@hooks/useTabSelection';
import { DelayOption, TabSelectionMode } from '@types';
import { formatClockTime } from '@utils/dateTime';
import { scheduleTabs } from '@utils/delayedTabsRuntime';
import { createPresetDelayOptions } from '@utils/delayPresets';
import {
  formatCompactCount,
  splitPresetLabel,
} from '@utils/presetFormatting';
import DonationButton from '../../../components/DonationButton';
import {
  ArrowUpRightIcon,
  BoltIcon,
  CalendarIcon,
  PresetOptionIcon,
  QueueIcon,
  RepeatIcon,
} from '../../../components/icons/DelayoIcons';
import PopupHeader from '../../../components/PopupHeader';
import TabScopeCard from '../../../components/TabScopeCard';
import { trackTabDelayed } from '../../../services/analytics';

function MainView(): React.ReactElement {
  const { i18n, t } = useTranslation();
  const { delayedTabs } = useDelayedTabs();
  const { loading: settingsLoading, settings } = useDelaySettings();
  const {
    activeTab,
    allWindowTabs,
    highlightedTabs,
    loading: tabsLoading,
    persistSelectedMode,
    selectedMode,
    setSelectedMode,
    tabsToDelay,
  } = useTabSelection();

  const loading = settingsLoading || tabsLoading;
  const locale =
    i18n.language ||
    document.documentElement.lang ||
    navigator.language ||
    'en';
  const translate = useCallback(
    (key: string, options?: Record<string, unknown>): string =>
      t(key, options) as string,
    [t]
  );

  const delayOptions = useMemo<DelayOption[]>(
    () =>
      createPresetDelayOptions({
        locale,
        settings,
        translate,
      }),
    [locale, settings, translate]
  );

  const turboTargetTime = useMemo(
    () => formatClockTime(Date.now() + 60 * 60 * 1000, locale),
    [locale]
  );

  const handleDelay = async (option: DelayOption): Promise<void> => {
    if (tabsToDelay.length === 0) {
      return;
    }

    await persistSelectedMode();

    const wakeTime =
      option.calculateTime?.() ??
      Date.now() +
        (option.hours ? option.hours * 60 * 60 * 1000 : 0) +
        (option.days ? option.days * 24 * 60 * 60 * 1000 : 0);

    void trackTabDelayed({
      presetId: option.id,
      count: tabsToDelay.length,
      mode: selectedMode,
    });

    await scheduleTabs(tabsToDelay, wakeTime);
    window.close();
  };

  const handleQuickTurbo = async (): Promise<void> => {
    if (tabsToDelay.length === 0) {
      return;
    }

    await persistSelectedMode();

    const wakeTime = Date.now() + 60 * 60 * 1000;

    void trackTabDelayed({
      presetId: 'quick_turbo',
      count: tabsToDelay.length,
      mode: selectedMode,
    });

    await scheduleTabs(tabsToDelay, wakeTime);
    window.close();
  };

  const handleModeChange = (mode: TabSelectionMode): void => {
    setSelectedMode(mode);
  };

  if (loading) {
    return (
      <div className='h-[560px] w-[600px] max-w-full bg-[var(--dl-bg)] px-5 py-4'>
        <div className='mb-3 flex items-center justify-between'>
          <div className='h-6 w-24 animate-pulse rounded-md bg-[var(--dl-well)]' />
          <div className='flex gap-1.5'>
            <div className='h-9 w-9 animate-pulse rounded-full bg-[var(--dl-well)]' />
            <div className='h-9 w-9 animate-pulse rounded-full bg-[var(--dl-well)]' />
          </div>
        </div>
        <div className='space-y-2.5'>
          <div className='h-10 animate-pulse rounded-xl bg-[var(--dl-well)]' />
          <div className='h-14 animate-pulse rounded-xl bg-[var(--dl-surface)]' />
          <div className='h-11 animate-pulse rounded-xl bg-[var(--dl-well)]' />
          <div className='grid grid-cols-3 gap-2.5'>
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                className='h-[82px] animate-pulse rounded-xl bg-[var(--dl-surface)]'
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className='dl-view-enter relative flex h-[560px] w-[600px] max-w-full flex-col overflow-hidden bg-[var(--dl-bg)] px-5 pb-3 pt-3.5'>
      <PopupHeader
        delayedCount={delayedTabs.length}
        showSettingsLink={true}
      />

      {/* Target Scope + Preview Row */}
      <div className='mb-2 space-y-1.5'>
        <div
          role='group'
          aria-label={t('popup.delay')}
          className='grid grid-cols-3 gap-1 rounded-xl border border-[var(--dl-border)] bg-[var(--dl-well)] p-1'
        >
          <button
            type='button'
            aria-pressed={selectedMode === 'active'}
            className={`dl-focus h-9 truncate rounded-lg px-2 text-[13px] font-medium transition-colors duration-150 ${
              selectedMode === 'active'
                ? 'border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] font-semibold text-[var(--dl-ink)] shadow-sm'
                : 'border border-transparent text-[var(--dl-ink-secondary)] hover:text-[var(--dl-ink)]'
            }`}
            onClick={() => handleModeChange('active')}
          >
            {t('popup.tabs.active')}
          </button>

          <button
            type='button'
            aria-pressed={selectedMode === 'highlighted'}
            className={`dl-focus h-9 truncate rounded-lg px-2 text-[13px] font-medium transition-colors duration-150 ${
              selectedMode === 'highlighted'
                ? 'border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] font-semibold text-[var(--dl-ink)] shadow-sm'
                : 'border border-transparent text-[var(--dl-ink-secondary)] hover:text-[var(--dl-ink)] disabled:cursor-not-allowed disabled:opacity-40'
            }`}
            onClick={() => handleModeChange('highlighted')}
            disabled={highlightedTabs.length <= 1}
          >
            {t('popup.tabs.highlighted')}
            {highlightedTabs.length > 1
              ? ` (${formatCompactCount(highlightedTabs.length)})`
              : ''}
          </button>

          <button
            type='button'
            aria-pressed={selectedMode === 'window'}
            className={`dl-focus h-9 truncate rounded-lg px-2 text-[13px] font-medium transition-colors duration-150 ${
              selectedMode === 'window'
                ? 'border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] font-semibold text-[var(--dl-ink)] shadow-sm'
                : 'border border-transparent text-[var(--dl-ink-secondary)] hover:text-[var(--dl-ink)]'
            }`}
            onClick={() => handleModeChange('window')}
          >
            {t('popup.tabs.window')}
            {allWindowTabs.length > 0
              ? ` (${formatCompactCount(allWindowTabs.length)})`
              : ''}
          </button>
        </div>

        <TabScopeCard
          selectedMode={selectedMode}
          activeTab={activeTab}
          highlightedCount={highlightedTabs.length}
          windowCount={allWindowTabs.length}
        />

        {/* Signature Quick Action: Turbo (+1h) */}
        <button
          type='button'
          className='dl-focus group flex h-10 w-full items-center justify-between rounded-xl bg-[var(--dl-turbo-bg)] px-4 text-[var(--dl-turbo-ink)] transition-colors duration-150 hover:bg-[var(--dl-turbo-bg-hover)] disabled:cursor-not-allowed disabled:opacity-50'
          onClick={() => void handleQuickTurbo()}
          disabled={tabsToDelay.length === 0}
          title={t('popup.quickTurboDesc')}
        >
          <span className='flex items-center gap-2.5'>
            <span className='flex h-6 w-6 items-center justify-center rounded-md bg-[var(--dl-turbo-badge-bg)] text-[var(--dl-turbo-badge-ink)]'>
              <BoltIcon size={14} filled={true} />
            </span>
            <span className='text-sm font-semibold tracking-tight'>
              {t('popup.quickTurbo')}
            </span>
          </span>

          <span className='flex items-center gap-2'>
            <span className='dl-tabular-mono text-[13px] font-semibold'>
              {turboTargetTime}
            </span>
            <ArrowUpRightIcon size={15} />
          </span>
        </button>
      </div>

      {/* 3x3 Schedule & Navigation Matrix */}
      <div className='grid flex-1 content-start grid-cols-2 gap-2 min-[460px]:grid-cols-3'>
        {delayOptions.map((option) => {
          const { title, meta } = splitPresetLabel(option.label);
          return (
            <button
              key={option.id}
              type='button'
              className='dl-focus group flex min-h-[66px] flex-col justify-start gap-1 rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface)] px-2.5 py-2 text-left transition-colors duration-150 hover:border-[var(--dl-ember)] hover:bg-[var(--dl-surface-elevated)] disabled:cursor-not-allowed disabled:opacity-50'
              onClick={() => void handleDelay(option)}
              disabled={tabsToDelay.length === 0}
              aria-label={option.label}
            >
              <div className='flex w-full items-center justify-between gap-2'>
                <span className='flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] text-[var(--dl-ink-muted)] transition-colors duration-150 group-hover:border-[var(--dl-ember)]/40 group-hover:bg-[var(--dl-ember-soft)] group-hover:text-[var(--dl-ember-text)]'>
                  <PresetOptionIcon presetId={option.id} size={15} />
                </span>
              </div>

              <div className='min-w-0'>
                <div className='truncate text-[13.5px] font-semibold leading-snug text-[var(--dl-ink)]'>
                  {title}
                </div>
                {meta && (
                  <div className='dl-tabular-mono mt-0.5 truncate text-xs font-medium text-[var(--dl-ink-muted)] group-hover:text-[var(--dl-ink-secondary)]'>
                    {meta}
                  </div>
                )}
              </div>
            </button>
          );
        })}

        <Link
          to='/custom-delay'
          className='dl-focus group flex min-h-[66px] flex-col justify-start gap-1 rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] px-2.5 py-2 text-left transition-colors duration-150 hover:border-[var(--dl-ember)] hover:bg-[var(--dl-surface)]'
          onClick={() => {
            void persistSelectedMode();
          }}
        >
          <div className='flex w-full items-center justify-between gap-2'>
            <span className='flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--dl-border)] bg-[var(--dl-ember-soft)] text-[var(--dl-ember-text)]'>
              <CalendarIcon size={15} />
            </span>
            <span className='flex h-6 w-6 items-center justify-center rounded-full border border-[var(--dl-border-strong)] text-[var(--dl-ink-muted)] transition-colors duration-150 group-hover:border-[var(--dl-ember)] group-hover:text-[var(--dl-ember-text)]'>
              <ArrowUpRightIcon size={12} />
            </span>
          </div>

          <div className='min-w-0'>
            <div className='line-clamp-2 text-[13px] font-semibold leading-snug text-[var(--dl-ink)]'>
              {t('popup.delayOptions.custom')}
            </div>
          </div>
        </Link>

        <Link
          to='/recurring-delay'
          className='dl-focus group flex min-h-[66px] flex-col justify-start gap-1 rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] px-2.5 py-2 text-left transition-colors duration-150 hover:border-[var(--dl-ember)] hover:bg-[var(--dl-surface)]'
          onClick={() => {
            void persistSelectedMode();
          }}
        >
          <div className='flex w-full items-center justify-between gap-2'>
            <span className='flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--dl-border)] bg-[var(--dl-ember-soft)] text-[var(--dl-ember-text)]'>
              <RepeatIcon size={15} />
            </span>
            <span className='flex h-6 w-6 items-center justify-center rounded-full border border-[var(--dl-border-strong)] text-[var(--dl-ink-muted)] transition-colors duration-150 group-hover:border-[var(--dl-ember)] group-hover:text-[var(--dl-ember-text)]'>
              <ArrowUpRightIcon size={12} />
            </span>
          </div>

          <div className='min-w-0'>
            <div className='line-clamp-2 text-[13px] font-semibold leading-snug text-[var(--dl-ink)]'>
              {t('popup.delayOptions.recurring')}
            </div>
          </div>
        </Link>
      </div>

      {/* Footer Rail */}
      <footer className='mt-2 flex items-center justify-between gap-2 border-t border-[var(--dl-border)] pt-2'>
        <Link
          to='/manage-tabs'
          className='dl-focus group inline-flex h-9 min-w-0 items-center gap-2 rounded-full border border-[var(--dl-border)] bg-[var(--dl-surface)] px-3.5 text-[13px] font-medium text-[var(--dl-ink-secondary)] transition-colors hover:border-[var(--dl-border-strong)] hover:text-[var(--dl-ink)]'
        >
          <QueueIcon
            size={14}
            className='shrink-0 text-[var(--dl-ink-muted)] transition-colors group-hover:text-[var(--dl-ember-text)]'
          />
          <span className='truncate'>{t('popup.actions.manageTabs')}</span>
          {delayedTabs.length > 0 && (
            <span
              className='dl-tabular-mono shrink-0 whitespace-nowrap rounded-full bg-[var(--dl-ember-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--dl-ember-text)]'
              title={delayedTabs.length > 999 ? String(delayedTabs.length) : undefined}
            >
              {formatCompactCount(delayedTabs.length)}
            </span>
          )}
        </Link>

        <DonationButton isCompact={true} />
      </footer>
    </div>
  );
}

export default MainView;
