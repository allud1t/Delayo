import React, { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import useDelayedTabs from '@hooks/useDelayedTabs';
import { DelayedTab } from '@types';
import { formatDateTime, formatTimeLeft } from '@utils/dateTime';
import {
  extractTabDomain,
  formatCompactCount,
  isRenderableFaviconUrl,
} from '@utils/presetFormatting';
import {
  ArrowUpRightIcon,
  CheckIcon,
  CheckSquareIcon,
  CloseIcon,
  EmptyQueueIllustration,
  GlobeIcon,
  HistoryIcon,
  RepeatIcon,
  TrashIcon,
} from '../../../components/icons/DelayoIcons';
import PopupHeader from '../../../components/PopupHeader';

function ManageTabsView(): React.ReactElement {
  const { t, i18n } = useTranslation();
  const { delayedTabs, loading, removeDelayedTabs, wakeDelayedTabs } =
    useDelayedTabs();
  const [selectedTabs, setSelectedTabs] = useState<string[]>([]);
  const [selectMode, setSelectMode] = useState(false);
  const [failedFavicons, setFailedFavicons] = useState<Record<string, boolean>>(
    {}
  );

  const locale =
    i18n.language ||
    document.documentElement.lang ||
    navigator.language ||
    'en';
  const timeLeftLabels = useMemo(
    () => ({
      day: t('manageTabs.timeUnits.day'),
      hour: t('manageTabs.timeUnits.hour'),
      minute: t('manageTabs.timeUnits.minute'),
      now: t('manageTabs.now'),
    }),
    [t]
  );

  const wakeTabNow = async (tab: DelayedTab): Promise<void> => {
    await wakeDelayedTabs([tab.id]);
    setSelectedTabs((current) => current.filter((id) => id !== tab.id));
  };

  const removeTab = async (tab: DelayedTab): Promise<void> => {
    await removeDelayedTabs([tab.id]);
    setSelectedTabs((current) => current.filter((id) => id !== tab.id));
  };

  const toggleSelectMode = (): void => {
    setSelectMode((current) => {
      if (current) {
        setSelectedTabs([]);
      }
      return !current;
    });
  };

  const toggleSelectAll = (): void => {
    setSelectedTabs((current) =>
      current.length === delayedTabs.length
        ? []
        : delayedTabs.map((tab) => tab.id)
    );
  };

  const toggleSelectTab = (tabId: string): void => {
    setSelectedTabs((current) =>
      current.includes(tabId)
        ? current.filter((id) => id !== tabId)
        : [...current, tabId]
    );
  };

  const wakeSelectedTabs = async (): Promise<void> => {
    await wakeDelayedTabs(selectedTabs);
    setSelectedTabs([]);
  };

  const removeSelectedTabs = async (): Promise<void> => {
    await removeDelayedTabs(selectedTabs);
    setSelectedTabs([]);
  };

  if (loading) {
    return (
      <div className='w-[600px] max-w-full bg-[var(--dl-bg)] px-5 py-4'>
        <div className='h-8 w-36 animate-pulse rounded-md bg-[var(--dl-well)]' />
        <div className='mt-3 space-y-2'>
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className='h-16 animate-pulse rounded-xl bg-[var(--dl-surface)]'
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className='dl-view-enter w-[600px] max-w-full bg-[var(--dl-bg)] px-5 pb-4 pt-4'>
      <PopupHeader
        title={t('manageTabs.title')}
        backTo='/'
        rightBadge={
          delayedTabs.length > 0
            ? formatCompactCount(delayedTabs.length)
            : undefined
        }
        rightAction={
          <button
            type='button'
            className='dl-focus inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--dl-border)] bg-[var(--dl-surface)] px-3 text-xs font-medium text-[var(--dl-ink-secondary)] transition-colors duration-150 hover:border-[var(--dl-border-strong)] hover:text-[var(--dl-ink)]'
            onClick={() => {
              void chrome.tabs.create({
                url: chrome.runtime.getURL('public/html/options.html?tab=history'),
              });
            }}
          >
            <HistoryIcon size={13} aria-hidden='true' />
            <span>{t('history.title')}</span>
          </button>
        }
      />

      {delayedTabs.length === 0 ? (
        <div className='dl-card flex flex-col items-center px-6 py-10 text-center'>
          <EmptyQueueIllustration className='mb-4' />
          <h2 className='font-display text-lg font-bold text-[var(--dl-ink)]'>
            {t('manageTabs.noTabs')}
          </h2>
          <p className='mt-1.5 max-w-[300px] text-[13px] leading-relaxed text-[var(--dl-ink-secondary)]'>
            {t('manageTabs.noDelayedTabs')}
          </p>
          <Link
            to='/'
            className='dl-focus mt-5 inline-flex h-10 items-center rounded-full bg-[var(--dl-ember)] px-5 text-[13px] font-semibold text-[var(--dl-ember-ink)] transition-colors hover:bg-[var(--dl-ember-hover)]'
          >
            {t('popup.notFound.backHome')}
          </Link>
        </div>
      ) : (
        <div className='flex flex-col gap-2.5'>
          {/* Action Toolbar */}
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <div className='flex items-center gap-1.5'>
              <button
                type='button'
                className={`dl-focus inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-colors ${
                  selectMode
                    ? 'border-[var(--dl-border-strong)] bg-[var(--dl-surface)] text-[var(--dl-ink)]'
                    : 'border-[var(--dl-border)] bg-[var(--dl-surface)] text-[var(--dl-ink-secondary)] hover:border-[var(--dl-border-strong)] hover:text-[var(--dl-ink)]'
                }`}
                onClick={toggleSelectMode}
                title={
                  selectMode
                    ? t('manageTabs.cancelSelection')
                    : t('manageTabs.selectMode')
                }
              >
                {selectMode ? (
                  <CloseIcon size={13} />
                ) : (
                  <CheckSquareIcon size={14} />
                )}
                <span>
                  {selectMode ? t('manageTabs.cancel') : t('manageTabs.select')}
                </span>
              </button>

              {selectMode && (
                <button
                  type='button'
                  className='dl-focus inline-flex h-9 items-center rounded-full border border-transparent px-3 text-[13px] font-medium text-[var(--dl-ink-secondary)] transition-colors hover:bg-[var(--dl-well)] hover:text-[var(--dl-ink)]'
                  onClick={toggleSelectAll}
                >
                  {selectedTabs.length === delayedTabs.length
                    ? t('manageTabs.deselectAll')
                    : t('manageTabs.selectAll')}
                </button>
              )}
            </div>

            {selectMode && selectedTabs.length > 0 && (
              <div className='flex items-center gap-1.5'>
                <button
                  type='button'
                  className='dl-focus inline-flex h-9 items-center gap-1 rounded-full bg-[var(--dl-ember)] px-3.5 text-[13px] font-semibold text-[var(--dl-ember-ink)] transition-colors hover:bg-[var(--dl-ember-hover)]'
                  onClick={() => void wakeSelectedTabs()}
                >
                  <span>
                    {t('manageTabs.wakeUp')} ({selectedTabs.length})
                  </span>
                </button>
                <button
                  type='button'
                  className='dl-focus inline-flex h-9 items-center rounded-full border border-[var(--dl-danger)]/40 bg-[var(--dl-danger-soft)] px-3.5 text-[13px] font-semibold text-[var(--dl-danger)] transition-colors hover:border-[var(--dl-danger)]'
                  onClick={() => void removeSelectedTabs()}
                >
                  {t('manageTabs.remove')} ({selectedTabs.length})
                </button>
              </div>
            )}
          </div>

          {/* Delayed Tab Rows */}
          <div className='max-h-[410px] space-y-2 overflow-y-auto pr-0.5'>
            {delayedTabs.map((tab) => {
              const isSelected = selectedTabs.includes(tab.id);
              const domain = extractTabDomain(tab.url);
              const showFavicon =
                isRenderableFaviconUrl(tab.favicon) && !failedFavicons[tab.id];

              return (
                <div
                  key={tab.id}
                  className={`flex items-center justify-between gap-2.5 rounded-xl border p-3.5 transition-colors ${
                    isSelected
                      ? 'border-[var(--dl-ember)] bg-[var(--dl-ember-soft)]'
                      : 'border-[var(--dl-border)] bg-[var(--dl-surface)] hover:border-[var(--dl-border-strong)]'
                  }`}
                >
                  <div className='flex min-w-0 flex-1 items-center gap-3'>
                    {selectMode && (
                      <button
                        type='button'
                        className={`dl-focus flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          isSelected
                            ? 'border-[var(--dl-ember)] bg-[var(--dl-ember)] text-[var(--dl-ember-ink)]'
                            : 'border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] text-transparent hover:border-[var(--dl-ember)]'
                        }`}
                        onClick={() => toggleSelectTab(tab.id)}
                        aria-label={t('manageTabs.toggleSelection')}
                        aria-pressed={isSelected}
                      >
                        <CheckIcon size={13} />
                      </button>
                    )}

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
                          size={15}
                          className='text-[var(--dl-ink-muted)]'
                        />
                      )}
                    </div>

                    <div className='min-w-0 flex-1'>
                      <div className='flex items-center gap-1.5'>
                        <span className='truncate text-sm font-medium text-[var(--dl-ink)]'>
                          {tab.title || t('manageTabs.untitledTab')}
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

                      <div className='mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--dl-ink-muted)]'>
                        {domain && (
                          <>
                            <span className='max-w-[130px] truncate'>
                              {domain}
                            </span>
                            <span aria-hidden='true'>·</span>
                          </>
                        )}
                        <span className='dl-tabular-mono'>
                          {formatDateTime(tab.wakeTime, locale)}
                        </span>
                        <span className='dl-tabular-mono rounded-md bg-[var(--dl-well)] px-2 py-0.5 text-[11px] font-semibold text-[var(--dl-ink-secondary)]'>
                          {formatTimeLeft(tab.wakeTime, timeLeftLabels)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {!selectMode && (
                    <div className='flex shrink-0 items-center gap-1.5'>
                      <button
                        type='button'
                        className='dl-focus inline-flex h-8 items-center gap-1 rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] px-3 text-xs font-semibold text-[var(--dl-ink)] transition-colors hover:border-[var(--dl-ember)] hover:bg-[var(--dl-ember)] hover:text-[var(--dl-ember-ink)]'
                        onClick={() => void wakeTabNow(tab)}
                      >
                        <span>{t('manageTabs.wakeUp')}</span>
                        <ArrowUpRightIcon size={12} />
                      </button>
                      <button
                        type='button'
                        className='dl-focus flex h-8 w-8 items-center justify-center rounded-full border border-[var(--dl-border)] text-[var(--dl-ink-muted)] transition-colors hover:border-[var(--dl-danger)]/40 hover:bg-[var(--dl-danger-soft)] hover:text-[var(--dl-danger)]'
                        onClick={() => void removeTab(tab)}
                        aria-label={t('manageTabs.remove')}
                        title={t('manageTabs.remove')}
                      >
                        <TrashIcon size={14} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default ManageTabsView;
