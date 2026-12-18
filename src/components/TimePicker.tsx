import React, { useEffect, useState } from 'react';

interface TimePickerProps {
  value: string; // format "HH:mm"
  onChange: (newTime: string) => void;
  isPopup?: boolean;
  className?: string;
}

const QUICK_TIMES = [
  { label: '09:00', value: '09:00' },
  { label: '14:00', value: '14:00' },
  { label: '18:00', value: '18:00' },
  { label: '21:00', value: '21:00' },
];

const formatPart = (rawValue: string, max: number): string => {
  const parsedValue = Number.parseInt(rawValue, 10);
  const safeValue = Number.isNaN(parsedValue)
    ? 0
    : Math.min(max, Math.max(0, parsedValue));

  return String(safeValue).padStart(2, '0');
};

function TimePicker({
  value = '09:00',
  onChange,
  isPopup = false,
  className = '',
}: TimePickerProps): React.ReactElement {
  const [hours, minutes] = (value || '09:00').split(':').map((v) => v || '00');
  const safeHour = formatPart(hours, 23);
  const safeMinute = formatPart(minutes, 59);
  const [hourDraft, setHourDraft] = useState(safeHour);
  const [minuteDraft, setMinuteDraft] = useState(safeMinute);

  useEffect(() => {
    setHourDraft(safeHour);
  }, [safeHour]);

  useEffect(() => {
    setMinuteDraft(safeMinute);
  }, [safeMinute]);

  const commitHour = (rawHour: string) => {
    const nextHour = formatPart(rawHour, 23);
    setHourDraft(nextHour);
    onChange(`${nextHour}:${safeMinute}`);
  };

  const commitMinute = (rawMinute: string) => {
    const nextMinute = formatPart(rawMinute, 59);
    setMinuteDraft(nextMinute);
    onChange(`${safeHour}:${nextMinute}`);
  };

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <div className='grid grid-cols-4 gap-1'>
        {QUICK_TIMES.map((qt) => {
          const active = value === qt.value;
          return (
            <button
              key={qt.value}
              type='button'
              className={`dl-focus dl-tabular-mono h-8 rounded-full border text-xs font-medium transition-colors ${
                active
                  ? 'border-[var(--dl-ember)] bg-[var(--dl-ember)] font-semibold text-[var(--dl-ember-ink)]'
                  : 'border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] text-[var(--dl-ink-secondary)] hover:border-[var(--dl-border-strong)] hover:bg-[var(--dl-well)] hover:text-[var(--dl-ink)]'
              }`}
              onClick={() => onChange(qt.value)}
            >
              {qt.label}
            </button>
          );
        })}
      </div>

      <div className='flex items-center gap-1.5 rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-1.5'>
        <label className='flex min-w-0 flex-1 items-center rounded-lg border border-transparent bg-[var(--dl-well)] px-2.5 transition-colors focus-within:border-[var(--dl-ember)] focus-within:bg-[var(--dl-surface)]'>
          <input
            type='number'
            min='0'
            max='23'
            step='1'
            inputMode='numeric'
            autoComplete='off'
            className={`no-spin dl-tabular-mono min-w-0 flex-1 bg-transparent text-center font-semibold text-[var(--dl-ink)] focus:outline-none ${
              isPopup ? 'h-10 text-[15px]' : 'h-11 text-base'
            }`}
            value={hourDraft}
            onChange={(event) => setHourDraft(event.target.value)}
            onBlur={(event) => commitHour(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                commitHour(event.currentTarget.value);
              }
            }}
            aria-label='Horas'
          />
          <span className='shrink-0 text-xs font-medium text-[var(--dl-ink-muted)]'>
            h
          </span>
        </label>

        <span className='dl-tabular-mono text-base font-bold text-[var(--dl-ink-muted)]'>
          :
        </span>

        <label className='flex min-w-0 flex-1 items-center rounded-lg border border-transparent bg-[var(--dl-well)] px-2.5 transition-colors focus-within:border-[var(--dl-ember)] focus-within:bg-[var(--dl-surface)]'>
          <input
            type='number'
            min='0'
            max='59'
            step='1'
            inputMode='numeric'
            autoComplete='off'
            className={`no-spin dl-tabular-mono min-w-0 flex-1 bg-transparent text-center font-semibold text-[var(--dl-ink)] focus:outline-none ${
              isPopup ? 'h-10 text-[15px]' : 'h-11 text-base'
            }`}
            value={minuteDraft}
            onChange={(event) => setMinuteDraft(event.target.value)}
            onBlur={(event) => commitMinute(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                commitMinute(event.currentTarget.value);
              }
            }}
            aria-label='Minutos'
          />
          <span className='shrink-0 text-xs font-medium text-[var(--dl-ink-muted)]'>
            min
          </span>
        </label>
      </div>
    </div>
  );
}

export default TimePicker;
