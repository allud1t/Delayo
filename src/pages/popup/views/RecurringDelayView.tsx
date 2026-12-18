import React, { useEffect, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import useTabSelection from '@hooks/useTabSelection';
import { RecurrencePattern } from '@types';
import { scheduleTabs } from '@utils/delayedTabsRuntime';
import { calculateNextWakeTime } from '@utils/recurrence';
import {
  ArrowUpRightIcon,
  ChevronDownIcon,
} from '../../../components/icons/DelayoIcons';
import PopupHeader from '../../../components/PopupHeader';
import TabScopeCard from '../../../components/TabScopeCard';
import TimePicker from '../../../components/TimePicker';
import { trackTabDelayed } from '../../../services/analytics';

function FieldGroup({
  htmlFor,
  label,
  children,
}: {
  htmlFor?: string;
  label: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div className='flex flex-col gap-1.5'>
      <label
        htmlFor={htmlFor}
        className='text-[11px] font-semibold text-[var(--dl-ink-muted)]'
      >
        {label}
      </label>
      {children}
    </div>
  );
}

function RecurringDelayView(): React.ReactElement {
  const { t } = useTranslation();
  const patternId = useId();
  const daysOfWeekId = useId();
  const dayOfMonthId = useId();
  const endDateId = useId();
  const {
    activeTab,
    allWindowTabs,
    highlightedTabs,
    loading,
    persistSelectedMode,
    selectedMode,
    tabsToDelay,
  } = useTabSelection();

  const [recurrenceType, setRecurrenceType] =
    useState<RecurrencePattern['type']>('daily');
  const [time, setTime] = useState('09:00');
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [dayOfMonth, setDayOfMonth] = useState(1);
  const [endDate, setEndDate] = useState('');

  const weekDays = useMemo(
    () => [
      { value: 0, label: t('common.weekdaysShort.sunday') },
      { value: 1, label: t('common.weekdaysShort.monday') },
      { value: 2, label: t('common.weekdaysShort.tuesday') },
      { value: 3, label: t('common.weekdaysShort.wednesday') },
      { value: 4, label: t('common.weekdaysShort.thursday') },
      { value: 5, label: t('common.weekdaysShort.friday') },
      { value: 6, label: t('common.weekdaysShort.saturday') },
    ],
    [t]
  );

  useEffect(() => {
    if (recurrenceType === 'daily') {
      setSelectedDays([0, 1, 2, 3, 4, 5, 6]);
      return;
    }

    if (recurrenceType === 'weekdays') {
      setSelectedDays([1, 2, 3, 4, 5]);
      return;
    }

    if (recurrenceType === 'weekly') {
      setSelectedDays([new Date().getDay()]);
    }
  }, [recurrenceType]);

  const toggleDay = (day: number): void => {
    setSelectedDays((current) =>
      current.includes(day)
        ? current.filter((value) => value !== day)
        : [...current, day].sort()
    );
  };

  const handleDelay = async (): Promise<void> => {
    if (tabsToDelay.length === 0) {
      return;
    }

    const recurrencePattern: RecurrencePattern = {
      type: recurrenceType,
      time,
      daysOfWeek: selectedDays,
      dayOfMonth: recurrenceType === 'monthly' ? dayOfMonth : undefined,
      endDate: endDate ? new Date(endDate).getTime() : undefined,
    };
    const firstWakeTime = calculateNextWakeTime(recurrencePattern);

    if (!firstWakeTime) {
      return;
    }

    await persistSelectedMode();
    void trackTabDelayed({
      presetId: 'recurring',
      count: tabsToDelay.length,
      mode: selectedMode,
    });
    await scheduleTabs(tabsToDelay, firstWakeTime, recurrencePattern);
    window.close();
  };

  if (loading) {
    return (
      <div className='w-[600px] max-w-full bg-[var(--dl-bg)] px-5 py-4'>
        <div className='h-8 w-36 animate-pulse rounded-md bg-[var(--dl-well)]' />
        <div className='mt-3 h-64 animate-pulse rounded-xl bg-[var(--dl-surface)]' />
      </div>
    );
  }

  const tabCountBadge = `${tabsToDelay.length} ${
    tabsToDelay.length === 1 ? t('common.tabs.singular') : t('common.tabs')
  }`;

  return (
    <div className='dl-view-enter w-[600px] max-w-full bg-[var(--dl-bg)] px-5 pb-4 pt-4'>
      <PopupHeader
        title={t('recurringDelay.title')}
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

      <div className='grid grid-cols-1 gap-2.5 min-[410px]:grid-cols-12'>
        <div className='dl-card flex flex-col gap-3 p-3.5 min-[410px]:col-span-6'>
          <FieldGroup htmlFor={patternId} label={t('recurringDelay.frequency')}>
            <div className='relative'>
              <select
                id={patternId}
                className='dl-focus h-10 w-full cursor-pointer appearance-none rounded-lg border border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] pl-3 pr-8 text-[13px] font-semibold text-[var(--dl-ink)] transition-colors hover:bg-[var(--dl-well)]'
                value={recurrenceType}
                onChange={(event) =>
                  setRecurrenceType(
                    event.target.value as RecurrencePattern['type']
                  )
                }
              >
                <option value='daily'>{t('recurringDelay.daily')}</option>
                <option value='weekdays'>{t('recurringDelay.weekdays')}</option>
                <option value='weekly'>{t('recurringDelay.weekly')}</option>
                <option value='monthly'>{t('recurringDelay.monthly')}</option>
                <option value='custom'>{t('customDelay.title')}</option>
              </select>
              <span className='pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--dl-ink-muted)]'>
                <ChevronDownIcon size={14} />
              </span>
            </div>
          </FieldGroup>

          {(recurrenceType === 'weekly' || recurrenceType === 'custom') && (
            <FieldGroup label={t('recurringDelay.selectDay')}>
              <div id={daysOfWeekId} className='grid grid-cols-7 gap-1'>
                {weekDays.map((day) => {
                  const selected = selectedDays.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type='button'
                      className={`dl-focus flex h-8 w-full items-center justify-center rounded-full border text-xs font-semibold transition-colors ${
                        selected
                          ? 'border-[var(--dl-ember)] bg-[var(--dl-ember)] text-[var(--dl-ember-ink)]'
                          : 'border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] text-[var(--dl-ink-secondary)] hover:bg-[var(--dl-well)] hover:text-[var(--dl-ink)]'
                      }`}
                      onClick={() => toggleDay(day.value)}
                      aria-label={t('recurringDelay.toggleDay', {
                        day: day.label,
                      })}
                      aria-pressed={selected}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            </FieldGroup>
          )}

          {recurrenceType === 'monthly' && (
            <FieldGroup
              htmlFor={dayOfMonthId}
              label={t('recurringDelay.selectDay')}
            >
              <div className='flex items-center gap-2'>
                <input
                  id={dayOfMonthId}
                  type='number'
                  className='dl-focus dl-tabular-mono h-10 w-20 rounded-lg border border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] px-2.5 text-center text-[13px] font-semibold text-[var(--dl-ink)]'
                  min='1'
                  max='31'
                  value={dayOfMonth}
                  onChange={(event) =>
                    setDayOfMonth(
                      Math.min(
                        31,
                        Math.max(1, parseInt(event.target.value, 10) || 1)
                      )
                    )
                  }
                />
                <span className='text-[13px] text-[var(--dl-ink-secondary)]'>
                  / 31
                </span>
              </div>
            </FieldGroup>
          )}

          <FieldGroup htmlFor={endDateId} label={t('manageTabs.endDate')}>
            <input
              id={endDateId}
              type='date'
              className='dl-focus dl-tabular-mono h-10 w-full rounded-lg border border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] px-2.5 text-[13px] font-medium text-[var(--dl-ink)]'
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              min={new Date().toISOString().split('T')[0]}
            />
          </FieldGroup>
        </div>

        <div className='dl-card p-3.5 min-[410px]:col-span-6'>
          <div className='mb-2 text-xs font-semibold text-[var(--dl-ink-muted)]'>
            {t('recurringDelay.selectTime')}
          </div>
          <TimePicker value={time} onChange={setTime} isPopup={true} />
        </div>
      </div>

      <div className='mt-3'>
        <button
          type='button'
          className='dl-focus group flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--dl-ember)] px-4 text-sm font-semibold text-[var(--dl-ember-ink)] transition-colors hover:bg-[var(--dl-ember-hover)] disabled:cursor-not-allowed disabled:opacity-45'
          onClick={() => void handleDelay()}
          disabled={
            tabsToDelay.length === 0 ||
            (recurrenceType === 'custom' && selectedDays.length === 0)
          }
        >
          <span>{t('recurringDelay.delayTab')}</span>
          <ArrowUpRightIcon size={15} />
        </button>
      </div>
    </div>
  );
}

export default RecurringDelayView;
