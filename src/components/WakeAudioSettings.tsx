import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';

interface WakeAudioSettingsProps {
  muteOnWake: boolean;
  pauseMediaOnWake: boolean;
  disabled?: boolean;
  permissionDenied?: boolean;
  muteInputId?: string;
  pauseMediaInputId?: string;
  variant?: 'card' | 'inline';
  onMuteChange: (enabled: boolean) => void | Promise<unknown>;
  onPauseMediaChange: (enabled: boolean) => void | Promise<unknown>;
}

interface ToggleRowProps {
  id: string;
  checked: boolean;
  disabled: boolean;
  title: string;
  description: string;
  onChange: (checked: boolean) => void | Promise<unknown>;
  extra?: React.ReactNode;
}

function ToggleRow({
  id,
  checked,
  disabled,
  title,
  description,
  onChange,
  extra,
}: ToggleRowProps): React.ReactElement {
  return (
    <div className='rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-3.5 sm:p-4'>
      <label
        htmlFor={id}
        className='flex cursor-pointer items-start justify-between gap-4'
      >
        <span className='block min-w-0'>
          <span className='block text-[13px] font-semibold text-[var(--dl-ink)]'>
            {title}
          </span>
          <span className='mt-1 block text-xs leading-relaxed text-[var(--dl-ink-muted)]'>
            {description}
          </span>
        </span>
        <span className='relative mt-0.5 inline-flex shrink-0 items-center'>
          <input
            id={id}
            type='checkbox'
            className='peer sr-only'
            checked={checked}
            disabled={disabled}
            aria-label={title}
            onChange={(event) => void onChange(event.currentTarget.checked)}
          />
          <span className='h-6 w-10 rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-well)] transition-colors peer-checked:border-[var(--dl-ember)] peer-checked:bg-[var(--dl-ember)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--dl-ember)] peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[var(--dl-surface)]' />
          <span className='pointer-events-none absolute left-1 h-4 w-4 rounded-full bg-[var(--dl-surface)] shadow-sm transition-transform peer-checked:translate-x-4 peer-checked:bg-[var(--dl-ember-ink)]' />
        </span>
      </label>
      {extra}
    </div>
  );
}

function WakeAudioSettings({
  muteOnWake,
  pauseMediaOnWake,
  disabled = false,
  permissionDenied = false,
  muteInputId,
  pauseMediaInputId,
  variant = 'card',
  onMuteChange,
  onPauseMediaChange,
}: WakeAudioSettingsProps): React.ReactElement {
  const { t } = useTranslation();
  const generatedMuteId = useId();
  const generatedPauseId = useId();
  const resolvedMuteId = muteInputId ?? generatedMuteId;
  const resolvedPauseId = pauseMediaInputId ?? generatedPauseId;

  const toggles = (
    <div className='space-y-3'>
      <ToggleRow
        id={resolvedMuteId}
        checked={muteOnWake}
        disabled={disabled}
        title={t('settings.wakeAudio.muteOnWake')}
        description={t('settings.wakeAudio.muteOnWakeDescription')}
        onChange={onMuteChange}
      />

      <ToggleRow
        id={resolvedPauseId}
        checked={pauseMediaOnWake}
        disabled={disabled}
        title={t('history.pauseMedia')}
        description={t('history.pauseMediaDescription')}
        onChange={onPauseMediaChange}
        extra={
          permissionDenied ? (
            <p
              role='status'
              className='mt-3 text-[13px] font-medium text-[var(--dl-ember-text)]'
            >
              {t('history.permissionDenied')}
            </p>
          ) : null
        }
      />
    </div>
  );

  if (variant === 'inline') {
    return toggles;
  }

  return (
    <div className='dl-card p-5 sm:p-6'>
      <h2 className='mb-3.5 border-b border-[var(--dl-border)] pb-3 font-display text-[17px] font-bold text-[var(--dl-ink)] sm:text-xl'>
        {t('settings.wakeAudio.title')}
      </h2>
      {toggles}
    </div>
  );
}

export default WakeAudioSettings;
