import React, { useEffect, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from './icons/DelayoIcons';

interface CustomCalendarProps {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  minDate?: Date;
  className?: string;
}

function CustomCalendar({
  selectedDate,
  onSelectDate,
  minDate = new Date(),
  className = '',
}: CustomCalendarProps): React.ReactElement {
  const { i18n, t } = useTranslation();
  const locale =
    i18n.language ||
    document.documentElement.lang ||
    navigator.language ||
    'pt-BR';

  const [viewDate, setViewDate] = useState<Date>(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1)
  );
  const [isNavigationOpen, setIsNavigationOpen] = useState(false);
  const [yearDraft, setYearDraft] = useState(
    String(selectedDate.getFullYear())
  );
  const navigationId = useId();

  const startOfMinDate = useMemo(() => {
    const d = new Date(minDate);
    d.setHours(0, 0, 0, 0);
    return d;
  }, [minDate]);

  const monthYearLabel = useMemo(() => {
    return viewDate.toLocaleDateString(locale, {
      month: 'long',
      year: 'numeric',
    });
  }, [viewDate, locale]);

  const monthOptions = useMemo(
    () =>
      Array.from({ length: 12 }, (_, month) => ({
        value: month,
        label: new Date(2020, month, 1).toLocaleDateString(locale, {
          month: 'short',
        }),
      })),
    [locale]
  );

  useEffect(() => {
    setYearDraft(String(viewDate.getFullYear()));
  }, [viewDate]);

  useEffect(() => {
    setViewDate(
      new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1)
    );
  }, [selectedDate]);

  const weekdays = useMemo(() => {
    const baseSunday = new Date(2023, 0, 1);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(baseSunday);
      d.setDate(baseSunday.getDate() + i);
      return d.toLocaleDateString(locale, { weekday: 'narrow' }).toUpperCase();
    });
  }, [locale]);

  const daysInGrid = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();

    const firstDayIndex = new Date(year, month, 1).getDay();
    const lastDate = new Date(year, month + 1, 0).getDate();
    const prevMonthLastDate = new Date(year, month, 0).getDate();

    const days: Array<{
      date: Date;
      isCurrentMonth: boolean;
      isDisabled: boolean;
      isSelected: boolean;
      isToday: boolean;
    }> = [];

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const sel = new Date(selectedDate);
    sel.setHours(0, 0, 0, 0);

    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthLastDate - i);
      d.setHours(0, 0, 0, 0);
      days.push({
        date: d,
        isCurrentMonth: false,
        isDisabled: d < startOfMinDate,
        isSelected: d.getTime() === sel.getTime(),
        isToday: d.getTime() === today.getTime(),
      });
    }

    for (let day = 1; day <= lastDate; day++) {
      const d = new Date(year, month, day);
      d.setHours(0, 0, 0, 0);
      days.push({
        date: d,
        isCurrentMonth: true,
        isDisabled: d < startOfMinDate,
        isSelected: d.getTime() === sel.getTime(),
        isToday: d.getTime() === today.getTime(),
      });
    }

    const remaining = (7 - (days.length % 7)) % 7;
    for (let day = 1; day <= remaining; day++) {
      const d = new Date(year, month + 1, day);
      d.setHours(0, 0, 0, 0);
      days.push({
        date: d,
        isCurrentMonth: false,
        isDisabled: d < startOfMinDate,
        isSelected: d.getTime() === sel.getTime(),
        isToday: d.getTime() === today.getTime(),
      });
    }

    return days;
  }, [viewDate, selectedDate, startOfMinDate]);

  const handlePrevMonth = () => {
    setViewDate((curr) => new Date(curr.getFullYear(), curr.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setViewDate((curr) => new Date(curr.getFullYear(), curr.getMonth() + 1, 1));
  };

  const handleMonthSelect = (month: number) => {
    setViewDate((curr) => new Date(curr.getFullYear(), month, 1));
    setIsNavigationOpen(false);
  };

  const commitYear = (rawYear: string) => {
    const parsedYear = Number.parseInt(rawYear, 10);
    if (Number.isNaN(parsedYear)) {
      setYearDraft(String(viewDate.getFullYear()));
      return;
    }

    const nextYear = Math.min(9999, Math.max(1, parsedYear));
    setYearDraft(String(nextYear));
    setViewDate((curr) => new Date(nextYear, curr.getMonth(), 1));
  };

  const handleSelect = (d: Date) => {
    const newSelected = new Date(d);
    newSelected.setHours(
      selectedDate.getHours(),
      selectedDate.getMinutes(),
      selectedDate.getSeconds(),
      0
    );
    setViewDate(new Date(newSelected.getFullYear(), newSelected.getMonth(), 1));
    onSelectDate(newSelected);
  };

  return (
    <div className={`relative ${className}`}>
      <div className='mb-2 flex items-center justify-between'>
        <button
          type='button'
          className='dl-focus flex h-8 w-8 items-center justify-center rounded-full border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] text-[var(--dl-ink-secondary)] transition-colors hover:border-[var(--dl-border-strong)] hover:text-[var(--dl-ink)]'
          onClick={handlePrevMonth}
          aria-label={t('calendar.previousMonth')}
        >
          <ChevronLeftIcon size={15} />
        </button>

        <button
          type='button'
          className='dl-focus inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-[13px] font-semibold capitalize text-[var(--dl-ink)] transition-colors hover:bg-[var(--dl-well)] hover:text-[var(--dl-ember-text)]'
          onClick={() => setIsNavigationOpen((current) => !current)}
          aria-expanded={isNavigationOpen}
          aria-controls={navigationId}
          aria-label={t(
            isNavigationOpen
              ? 'calendar.closeNavigation'
              : 'calendar.openNavigation'
          )}
        >
          <span>{monthYearLabel}</span>
          <ChevronDownIcon
            size={13}
            className={`transition-transform duration-150 ${
              isNavigationOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        <button
          type='button'
          className='dl-focus flex h-8 w-8 items-center justify-center rounded-full border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] text-[var(--dl-ink-secondary)] transition-colors hover:border-[var(--dl-border-strong)] hover:text-[var(--dl-ink)]'
          onClick={handleNextMonth}
          aria-label={t('calendar.nextMonth')}
        >
          <ChevronRightIcon size={15} />
        </button>
      </div>

      {isNavigationOpen && (
        <div
          id={navigationId}
          style={{ boxShadow: 'var(--dl-shadow-popover)' }}
          className='absolute left-0 right-0 top-10 z-20 rounded-xl border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] p-2.5'
        >
          <div className='mb-2 flex items-center justify-between gap-2'>
            <span className='text-xs font-medium text-[var(--dl-ink-muted)]'>
              {t('calendar.year')}
            </span>
            <input
              type='number'
              min='1'
              max='9999'
              step='1'
              inputMode='numeric'
              autoComplete='off'
              className='dl-focus dl-tabular-mono h-8 w-20 rounded-md border border-[var(--dl-border-strong)] bg-[var(--dl-well)] px-2 text-center text-[13px] font-semibold text-[var(--dl-ink)]'
              value={yearDraft}
              onChange={(event) => setYearDraft(event.target.value)}
              onBlur={(event) => commitYear(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  commitYear(event.currentTarget.value);
                }
              }}
              aria-label={t('calendar.year')}
            />
          </div>

          <div className='grid grid-cols-4 gap-1'>
            {monthOptions.map((month) => {
              const active = viewDate.getMonth() === month.value;
              return (
                <button
                  key={month.value}
                  type='button'
                  className={`dl-focus h-8 rounded-md text-xs font-semibold capitalize transition-colors ${
                    active
                      ? 'bg-[var(--dl-ember)] text-[var(--dl-ember-ink)]'
                      : 'border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] text-[var(--dl-ink-secondary)] hover:bg-[var(--dl-well)] hover:text-[var(--dl-ink)]'
                  }`}
                  onClick={() => handleMonthSelect(month.value)}
                >
                  {month.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className='mb-1 grid grid-cols-7 text-center'>
        {weekdays.map((day, idx) => (
          <span
            key={`${day}-${idx}`}
            className='py-1 text-[11px] font-semibold tracking-wider text-[var(--dl-ink-muted)]'
          >
            {day}
          </span>
        ))}
      </div>

      <div className='grid grid-cols-7 gap-0.5 text-center'>
        {daysInGrid.map((item, idx) => {
          const dayNumber = item.date.getDate();

          let cellClasses =
            'dl-focus dl-tabular-mono mx-auto flex h-8 w-8 items-center justify-center rounded-lg text-[13px] font-medium transition-colors ';

          if (item.isSelected) {
            cellClasses +=
              'bg-[var(--dl-ember)] font-bold text-[var(--dl-ember-ink)]';
          } else if (item.isDisabled) {
            cellClasses +=
              'cursor-not-allowed text-[var(--dl-ink-muted)] opacity-30';
          } else if (item.isToday) {
            cellClasses +=
              'border border-[var(--dl-ember)] font-semibold text-[var(--dl-ember-text)] hover:bg-[var(--dl-ember-soft)]';
          } else if (!item.isCurrentMonth) {
            cellClasses +=
              'text-[var(--dl-ink-muted)] opacity-55 hover:bg-[var(--dl-well)]';
          } else {
            cellClasses +=
              'text-[var(--dl-ink)] hover:bg-[var(--dl-well)]';
          }

          return (
            <button
              key={`${item.date.toISOString()}-${idx}`}
              type='button'
              disabled={item.isDisabled}
              className={cellClasses}
              onClick={() => handleSelect(item.date)}
            >
              {dayNumber}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default CustomCalendar;
