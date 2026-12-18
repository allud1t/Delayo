import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import useTabSelection from '@hooks/useTabSelection';
import { scheduleTabs } from '@utils/delayedTabsRuntime';
import CustomCalendar from '../../../components/CustomCalendar';
import { ArrowUpRightIcon } from '../../../components/icons/DelayoIcons';
import PopupHeader from '../../../components/PopupHeader';
import TabScopeCard from '../../../components/TabScopeCard';
import TimePicker from '../../../components/TimePicker';
import { trackTabDelayed } from '../../../services/analytics';

function CustomDelayView(): React.ReactElement {
  const { i18n, t } = useTranslation();
  const locale =
    i18n.language ||
    document.documentElement.lang ||
    navigator.language ||
    'pt-BR';

  const {
    activeTab,
    allWindowTabs,
    highlightedTabs,
    loading,
    persistSelectedMode,
    selectedMode,
    tabsToDelay,
  } = useTabSelection();

  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    return d;
  });

  const timeString = useMemo(() => {
    const hours = String(selectedDate.getHours()).padStart(2, '0');
    const minutes = String(selectedDate.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  }, [selectedDate]);

  const handleTimeChange = (newTime: string) => {
    const [h, m] = newTime.split(':').map((v) => parseInt(v, 10) || 0);
    const updated = new Date(selectedDate);
    updated.setHours(h, m, 0, 0);
    setSelectedDate(updated);
  };

  const handleDateChange = (newDate: Date) => {
    setSelectedDate(newDate);
  };

  const setOffsetDays = (days: number) => {
    const updated = new Date();
    updated.setDate(updated.getDate() + days);
    updated.setHours(selectedDate.getHours(), selectedDate.getMinutes(), 0, 0);
    setSelectedDate(updated);
  };

  const formattedSummary = useMemo(() => {
    return selectedDate.toLocaleDateString(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [selectedDate, locale]);

  const handleDelay = async (): Promise<void> => {
    if (tabsToDelay.length === 0) {
      return;
    }

    await persistSelectedMode();
    void trackTabDelayed({
      presetId: 'custom',
      count: tabsToDelay.length,
      mode: selectedMode,
    });
    await scheduleTabs(tabsToDelay, selectedDate.getTime());
    window.close();
  };

  if (loading) {
    return (
      <div className='w-[600px] max-w-full bg-[var(--dl-bg)] px-5 py-4'>
        <div className='h-8 w-36 animate-pulse rounded-md bg-[var(--dl-well)]' />
        <div className='mt-3 h-72 animate-pulse rounded-xl bg-[var(--dl-surface)]' />
      </div>
    );
  }

  const todayDate = new Date();
  const tomorrowDate = new Date(Date.now() + 86400000);
  const plus2Date = new Date(Date.now() + 2 * 86400000);
  const plus7Date = new Date(Date.now() + 7 * 86400000);

  const selectedDayString = selectedDate.toDateString();
  const isToday = todayDate.toDateString() === selectedDayString;
  const isTomorrow = tomorrowDate.toDateString() === selectedDayString;
  const isPlus2 = plus2Date.toDateString() === selectedDayString;
  const isPlus7 = plus7Date.toDateString() === selectedDayString;

  const tabCountBadge = `${tabsToDelay.length} ${
    tabsToDelay.length === 1 ? t('common.tabs.singular') : t('common.tabs')
  }`;

  return (
    <div className='dl-view-enter w-[600px] max-w-full bg-[var(--dl-bg)] px-5 pb-4 pt-4'>
      <PopupHeader
        title={t('customDelay.title')}
        backTo='/'
        rightBadge={tabCountBadge}
      />

      <div className='mb-3'>
        <TabScopeCard
          selectedMode={selectedMode}
          activeTab={activeTab}
          highlightedCount={highlightedTabs.length}
          windowCount={allWindowTabs.length}
          compact={true}
        />
      </div>

      {/* Quick Offset Pills */}
      <div className='mb-2.5 grid grid-cols-4 gap-1.5'>
        {[
          { label: t('settings.laterToday'), days: 0, active: isToday },
          { label: t('settings.tomorrow'), days: 1, active: isTomorrow },
          { label: '+2d', days: 2, active: isPlus2 },
          { label: '+7d', days: 7, active: isPlus7 },
        ].map((chip) => (
          <button
            key={chip.days}
            type='button'
            className={`dl-focus h-9 truncate rounded-full border px-2 text-xs font-medium transition-colors ${
              chip.active
                ? 'border-[var(--dl-ember)] bg-[var(--dl-ember)] font-semibold text-[var(--dl-ember-ink)]'
                : 'border-[var(--dl-border)] bg-[var(--dl-surface)] text-[var(--dl-ink-secondary)] hover:border-[var(--dl-border-strong)] hover:bg-[var(--dl-well)] hover:text-[var(--dl-ink)]'
            }`}
            onClick={() => setOffsetDays(chip.days)}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Two-Column Date & Time Studio */}
      <div className='grid grid-cols-1 gap-2.5 min-[410px]:grid-cols-12'>
        <div className='dl-card p-3.5 min-[410px]:col-span-7'>
          <div className='mb-2 text-xs font-semibold text-[var(--dl-ink-muted)]'>
            {t('customDelay.selectDateTime')}
          </div>
          <CustomCalendar
            selectedDate={selectedDate}
            onSelectDate={handleDateChange}
          />
        </div>

        <div className='dl-card flex flex-col justify-between p-3.5 min-[410px]:col-span-5'>
          <div>
            <div className='mb-2 text-xs font-semibold text-[var(--dl-ink-muted)]'>
              {t('recurringDelay.selectTime')}
            </div>
            <TimePicker
              value={timeString}
              onChange={handleTimeChange}
              isPopup={true}
            />
          </div>

          <div className='mt-3 rounded-lg border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-3'>
            <div className='text-[11px] font-medium uppercase tracking-wider text-[var(--dl-ink-muted)]'>
              {t('popup.delay')}
            </div>
            <div className='dl-tabular-mono mt-0.5 text-[13px] font-semibold capitalize text-[var(--dl-ember-text)]'>
              {formattedSummary}
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Action */}
      <div className='mt-3'>
        <button
          type='button'
          className='dl-focus group flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--dl-ember)] px-4 text-sm font-semibold text-[var(--dl-ember-ink)] transition-colors hover:bg-[var(--dl-ember-hover)] disabled:cursor-not-allowed disabled:opacity-45'
          onClick={() => void handleDelay()}
          disabled={tabsToDelay.length === 0}
        >
          <span>{t('customDelay.delayTab')}</span>
          <ArrowUpRightIcon size={15} />
        </button>
      </div>
    </div>
  );
}

export default CustomDelayView;
