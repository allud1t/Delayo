import React, { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import useDelaySettings from '@hooks/useDelaySettings';
import useHistorySettings from '@hooks/useHistorySettings';
import {
  CheckIcon,
  ChevronDownIcon,
} from '../../components/icons/DelayoIcons';
import TimePicker from '../../components/TimePicker';
import WakeAudioSettings from '../../components/WakeAudioSettings';
import {
  isAnalyticsEnabled,
  setAnalyticsEnabled,
} from '../../services/analytics';

interface DelaySettingsComponentProps {
  isPopup?: boolean;
}

function RadioPill({
  checked,
  label,
  name,
  onChange,
}: {
  checked: boolean;
  label: string;
  name: string;
  onChange: () => void;
}): React.ReactElement {
  return (
    <label
      className={`relative inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-[13px] font-medium transition-colors ${
        checked
          ? 'border-[var(--dl-ember)] bg-[var(--dl-ember-soft)] text-[var(--dl-ink)]'
          : 'border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] text-[var(--dl-ink-secondary)] hover:border-[var(--dl-border-strong)] hover:text-[var(--dl-ink)]'
      }`}
    >
      <input
        type='radio'
        name={name}
        className='sr-only'
        checked={checked}
        onChange={onChange}
      />
      <span
        className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border ${
          checked
            ? 'border-[var(--dl-ember)]'
            : 'border-[var(--dl-border-strong)]'
        }`}
      >
        {checked && (
          <span className='h-2 w-2 rounded-full bg-[var(--dl-ember)]' />
        )}
      </span>
      <span>{label}</span>
    </label>
  );
}

function DelaySettingsComponent({
  isPopup = false,
}: DelaySettingsComponentProps): React.ReactElement {
  const { t } = useTranslation();
  const analyticsToggleId = useId();
  const laterTodayId = useId();
  const weekendDayId = useId();
  const nextWeekDayId = useId();
  const minMonthsId = useId();
  const maxMonthsId = useId();

  const { loading, resetSettings, saveSettings, settings, updateSetting } =
    useDelaySettings();
  const {
    settings: historySettings,
    saving: historySaving,
    permissionDenied,
    setMuteOnWake,
    setPauseMediaOnWake,
  } = useHistorySettings();
  const [saved, setSaved] = useState(false);
  const [analyticsActive, setAnalyticsActive] = useState(true);

  useEffect(() => {
    void isAnalyticsEnabled().then(setAnalyticsActive);
  }, []);

  useEffect(() => {
    if (!saved) {
      return undefined;
    }

    const timeout = window.setTimeout(() => setSaved(false), 2400);

    return () => window.clearTimeout(timeout);
  }, [saved]);

  const handleSave = async (): Promise<void> => {
    await saveSettings();
    await setAnalyticsEnabled(analyticsActive);
    setSaved(true);
  };

  if (loading) {
    return (
      <div className='dl-card p-6'>
        <div className='h-6 w-48 animate-pulse rounded-md bg-[var(--dl-well)]' />
        <div className='mt-4 space-y-3'>
          <div className='h-14 animate-pulse rounded-xl bg-[var(--dl-surface-elevated)]' />
          <div className='h-20 animate-pulse rounded-xl bg-[var(--dl-surface-elevated)]' />
        </div>
      </div>
    );
  }

  return (
    <div className='space-y-4'>
      <WakeAudioSettings
        muteOnWake={historySettings.muteOnWake !== false}
        pauseMediaOnWake={historySettings.pauseMediaOnWake}
        disabled={historySaving}
        permissionDenied={permissionDenied}
        variant='card'
        onMuteChange={setMuteOnWake}
        onPauseMediaChange={setPauseMediaOnWake}
      />

      <div className='dl-card p-5 sm:p-6'>
      <div className='mb-5 flex items-center justify-between gap-3 border-b border-[var(--dl-border)] pb-3.5'>
        <h2 className='font-display text-[17px] font-bold text-[var(--dl-ink)] sm:text-xl'>
          {t('settings.defaultDelayOptions')}
        </h2>
        {saved && (
          <div
            className='dl-toast-drop inline-flex items-center gap-1.5 rounded-full bg-[var(--dl-success-soft)] px-3 py-1 text-xs font-semibold text-[var(--dl-success)]'
            role='status'
            aria-live='polite'
          >
            <CheckIcon size={13} />
            <span>{t('settings.saved')}</span>
          </div>
        )}
      </div>

      <div
        className={`grid gap-4 ${
          isPopup ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'
        }`}
      >
        {/* Daily Defaults Column */}
        <div className='space-y-4'>
          <div className='rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-4'>
            <label
              htmlFor={laterTodayId}
              className='block text-[13px] font-semibold text-[var(--dl-ink)]'
            >
              {t('settings.laterToday')}
            </label>
            <div className='mt-2 flex items-center gap-2'>
              <input
                id={laterTodayId}
                type='number'
                className='dl-focus dl-tabular-mono h-10 w-24 rounded-lg border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] px-2.5 text-center text-[15px] font-semibold text-[var(--dl-ink)]'
                min='1'
                max='12'
                value={settings.laterToday}
                onChange={(event) =>
                  updateSetting(
                    'laterToday',
                    parseInt(event.target.value, 10) || 1
                  )
                }
              />
              <span className='text-[13px] font-medium text-[var(--dl-ink-secondary)]'>
                {t('settings.hours')}
              </span>
            </div>
          </div>

          <div className='rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-4'>
            <span className='mb-2 block text-[13px] font-semibold text-[var(--dl-ink)]'>
              {t('settings.tonight')}
            </span>
            <TimePicker
              value={settings.tonightTime}
              onChange={(newTime) => updateSetting('tonightTime', newTime)}
              isPopup={isPopup}
            />
          </div>

          <div className='rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-4'>
            <span className='mb-2 block text-[13px] font-semibold text-[var(--dl-ink)]'>
              {t('settings.tomorrow')}
            </span>
            <TimePicker
              value={settings.tomorrowTime}
              onChange={(newTime) => updateSetting('tomorrowTime', newTime)}
              isPopup={isPopup}
            />
          </div>
        </div>

        {/* Weekly, Monthly & Horizon Rules Column */}
        <div className='space-y-4'>
          <div className='rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-4'>
            <label
              htmlFor={weekendDayId}
              className='mb-2 block text-[13px] font-semibold text-[var(--dl-ink)]'
            >
              {t('settings.weekend')}
            </label>
            <div className='flex flex-col gap-2.5'>
              <div className='relative w-full max-w-xs'>
                <select
                  id={weekendDayId}
                  className='dl-focus h-10 w-full cursor-pointer appearance-none rounded-lg border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] pl-3 pr-8 text-[13px] font-semibold text-[var(--dl-ink)]'
                  value={settings.weekendDay}
                  onChange={(event) =>
                    updateSetting(
                      'weekendDay',
                      event.target.value as 'saturday' | 'sunday'
                    )
                  }
                >
                  <option value='saturday'>{t('popup.weekdays.saturday')}</option>
                  <option value='sunday'>{t('popup.weekdays.sunday')}</option>
                </select>
                <span className='pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--dl-ink-muted)]'>
                  <ChevronDownIcon size={14} />
                </span>
              </div>
              <TimePicker
                value={settings.weekendTime}
                onChange={(newTime) => updateSetting('weekendTime', newTime)}
                isPopup={isPopup}
              />
            </div>
          </div>

          <div className='rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-4'>
            <span className='mb-2 block text-[13px] font-semibold text-[var(--dl-ink)]'>
              {t('settings.nextWeek')}
            </span>
            <div className='mb-2.5 flex flex-wrap gap-2'>
              <RadioPill
                name='nextWeekOption'
                checked={settings.nextWeekSameDay}
                label={t('settings.sameDayOfWeek')}
                onChange={() => updateSetting('nextWeekSameDay', true)}
              />
              <RadioPill
                name='nextWeekOption'
                checked={!settings.nextWeekSameDay}
                label={t('settings.specificDay')}
                onChange={() => updateSetting('nextWeekSameDay', false)}
              />
            </div>

            <div className='flex flex-col gap-2.5'>
              {!settings.nextWeekSameDay && (
                <div className='relative w-full max-w-xs'>
                  <select
                    id={nextWeekDayId}
                    aria-label={t('settings.specificDay')}
                    className='dl-focus h-10 w-full cursor-pointer appearance-none rounded-lg border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] pl-3 pr-8 text-[13px] font-semibold text-[var(--dl-ink)]'
                    value={settings.nextWeekDay}
                    onChange={(event) =>
                      updateSetting(
                        'nextWeekDay',
                        parseInt(event.target.value, 10)
                      )
                    }
                  >
                    <option value='0'>{t('popup.weekdays.sunday')}</option>
                    <option value='1'>{t('popup.weekdays.monday')}</option>
                    <option value='2'>{t('popup.weekdays.tuesday')}</option>
                    <option value='3'>{t('popup.weekdays.wednesday')}</option>
                    <option value='4'>{t('popup.weekdays.thursday')}</option>
                    <option value='5'>{t('popup.weekdays.friday')}</option>
                    <option value='6'>{t('popup.weekdays.saturday')}</option>
                  </select>
                  <span className='pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--dl-ink-muted)]'>
                    <ChevronDownIcon size={14} />
                  </span>
                </div>
              )}
              <TimePicker
                value={settings.nextWeekTime}
                onChange={(newTime) => updateSetting('nextWeekTime', newTime)}
                isPopup={isPopup}
              />
            </div>
          </div>

          <div className='rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-4'>
            <span className='mb-2 block text-[13px] font-semibold text-[var(--dl-ink)]'>
              {t('settings.nextMonth')}
            </span>
            <div className='flex flex-wrap gap-2'>
              <RadioPill
                name='nextMonthOption'
                checked={settings.nextMonthSameDay}
                label={t('settings.sameDayOfMonth')}
                onChange={() => updateSetting('nextMonthSameDay', true)}
              />
              <RadioPill
                name='nextMonthOption'
                checked={!settings.nextMonthSameDay}
                label={t('settings.sameDayOfWeek')}
                onChange={() => updateSetting('nextMonthSameDay', false)}
              />
            </div>
          </div>

          <div className='rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-4'>
            <span className='mb-2 block text-[13px] font-semibold text-[var(--dl-ink)]'>
              {t('settings.someday')}
            </span>
            <div className='grid grid-cols-2 gap-3'>
              <div>
                <label
                  htmlFor={minMonthsId}
                  className='mb-1 block text-xs font-medium text-[var(--dl-ink-muted)]'
                >
                  {t('settings.minMonths')}
                </label>
                <input
                  id={minMonthsId}
                  type='number'
                  className='dl-focus dl-tabular-mono h-10 w-full rounded-lg border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] px-2.5 text-center text-[15px] font-semibold text-[var(--dl-ink)]'
                  min='1'
                  max='12'
                  value={settings.somedayMinMonths}
                  onChange={(event) =>
                    updateSetting(
                      'somedayMinMonths',
                      parseInt(event.target.value, 10) || 1
                    )
                  }
                />
              </div>
              <div>
                <label
                  htmlFor={maxMonthsId}
                  className='mb-1 block text-xs font-medium text-[var(--dl-ink-muted)]'
                >
                  {t('settings.maxMonths')}
                </label>
                <input
                  id={maxMonthsId}
                  type='number'
                  className='dl-focus dl-tabular-mono h-10 w-full rounded-lg border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] px-2.5 text-center text-[15px] font-semibold text-[var(--dl-ink)]'
                  min={settings.somedayMinMonths + 1}
                  max='36'
                  value={settings.somedayMaxMonths}
                  onChange={(event) =>
                    updateSetting(
                      'somedayMaxMonths',
                      parseInt(event.target.value, 10) ||
                        settings.somedayMinMonths + 1
                    )
                  }
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Local Analytics Toggle */}
      <div className='mt-4 rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-4'>
        <label
          htmlFor={analyticsToggleId}
          className='flex cursor-pointer items-center justify-between gap-4'
        >
          <div className='min-w-0'>
            <span className='block text-[13px] font-semibold text-[var(--dl-ink)]'>
              {t('settings.analytics.title')}
            </span>
            <span className='mt-0.5 block text-xs leading-relaxed text-[var(--dl-ink-muted)]'>
              {t('settings.analytics.description')}
            </span>
          </div>
          <span className='relative inline-flex shrink-0 items-center'>
            <input
              id={analyticsToggleId}
              type='checkbox'
              className='peer sr-only'
              checked={analyticsActive}
              onChange={(e) => setAnalyticsActive(e.target.checked)}
              aria-label={t('settings.analytics.title')}
            />
            <span className='h-6 w-10 rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-well)] transition-colors peer-checked:border-[var(--dl-ember)] peer-checked:bg-[var(--dl-ember)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--dl-ember)] peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[var(--dl-surface)]' />
            <span className='pointer-events-none absolute left-1 h-4 w-4 rounded-full bg-[var(--dl-surface)] shadow-sm transition-transform peer-checked:translate-x-4 peer-checked:bg-[var(--dl-ember-ink)]' />
          </span>
        </label>
      </div>

      {/* Actions */}
      <div className='mt-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--dl-border)] pt-4'>
        <button
          type='button'
          className='dl-focus inline-flex h-10 items-center rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] px-4 text-[13px] font-semibold text-[var(--dl-ink-secondary)] transition-colors hover:bg-[var(--dl-well)] hover:text-[var(--dl-ink)]'
          onClick={resetSettings}
        >
          {t('settings.reset')}
        </button>
        <button
          type='button'
          className='dl-focus inline-flex h-10 items-center rounded-full bg-[var(--dl-ember)] px-5 text-[13px] font-semibold text-[var(--dl-ember-ink)] transition-colors hover:bg-[var(--dl-ember-hover)]'
          onClick={() => void handleSave()}
        >
          {t('common.save')}
        </button>
      </div>
    </div>
    </div>
  );
}

export default DelaySettingsComponent;
