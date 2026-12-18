import React, { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AnalyticsStats } from '@types';
import {
  getAnalyticsStats,
  isAnalyticsEnabled,
  setAnalyticsEnabled,
} from '../services/analytics';
import {
  formatAnalyticsNumber,
  getAnalyticsPresetLabel,
} from '../utils/analyticsPresentation';
import { ChartIcon } from './icons/DelayoIcons';

interface ProductivityStatsProps {
  showAnalyticsToggle?: boolean;
}

function ProductivityStats({
  showAnalyticsToggle = true,
}: ProductivityStatsProps): React.ReactElement {
  const { i18n, t } = useTranslation();
  const toggleId = useId();
  const [stats, setStats] = useState<AnalyticsStats | null>(null);
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    async function loadStats() {
      const isEnabled = await isAnalyticsEnabled();
      setEnabled(isEnabled);
      const data = await getAnalyticsStats();
      setStats(data);
    }
    void loadStats();
  }, []);

  const handleToggleAnalytics = async (newVal: boolean) => {
    setEnabled(newVal);
    await setAnalyticsEnabled(newVal);
  };

  const totalDelayed = stats?.totalDelayedTabs || 0;
  const totalWoken = stats?.totalWokenTabs || 0;
  const estimatedFocusMinutes = totalDelayed * 15;
  const focusHours = Math.floor(estimatedFocusMinutes / 60);
  const focusRemainingMinutes = estimatedFocusMinutes % 60;
  const formattedTotalDelayed = formatAnalyticsNumber(
    totalDelayed,
    i18n.language
  );
  const formattedTotalWoken = formatAnalyticsNumber(totalWoken, i18n.language);

  let topPresetName = '—';
  if (stats && stats.presetUsageCount) {
    const entries = Object.entries(stats.presetUsageCount);
    if (entries.length > 0) {
      entries.sort((a, b) => b[1] - a[1]);
      topPresetName = getAnalyticsPresetLabel(entries[0][0], t);
    }
  }

  const focusLabel =
    focusHours > 0
      ? `~${formatAnalyticsNumber(focusHours, i18n.language)}${t('stats.hours')} ${formatAnalyticsNumber(focusRemainingMinutes, i18n.language)}${t('stats.minutes')}`
      : `~${formatAnalyticsNumber(focusRemainingMinutes, i18n.language)}${t('stats.minutes')}`;

  return (
    <div className='dl-card p-5'>
      <div className='mb-4 flex items-center justify-between gap-3'>
        <div className='flex items-center gap-2'>
          <span className='flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--dl-border)] bg-[var(--dl-well)] text-[var(--dl-ink-secondary)]'>
            <ChartIcon size={15} />
          </span>
          <h2 className='font-display text-[17px] font-bold text-[var(--dl-ink)]'>
            {t('stats.title')}
          </h2>
        </div>

        <span className='dl-tabular-mono rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] px-3 py-1 text-xs font-medium text-[var(--dl-ink-secondary)]'>
          {formattedTotalDelayed} {t('common.tabs')}
        </span>
      </div>

      {totalDelayed === 0 ? (
        <div className='rounded-xl border border-dashed border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] px-4 py-8 text-center text-sm text-[var(--dl-ink-muted)]'>
          {t('stats.noData')}
        </div>
      ) : (
        <div
          className={`grid gap-2.5 ${
            showAnalyticsToggle
              ? 'grid-cols-2 sm:grid-cols-4'
              : 'grid-cols-2'
          }`}
        >
          <div className='rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-3.5'>
            <div className='text-xs font-medium text-[var(--dl-ink-muted)]'>
              {t('stats.totalDelayed')}
            </div>
            <div className='dl-tabular-mono mt-1.5 text-2xl font-bold tracking-tight text-[var(--dl-ember-text)]'>
              {formattedTotalDelayed}
            </div>
          </div>

          <div className='rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-3.5'>
            <div className='text-xs font-medium text-[var(--dl-ink-muted)]'>
              {t('stats.totalWoken')}
            </div>
            <div className='dl-tabular-mono mt-1.5 text-2xl font-bold tracking-tight text-[var(--dl-success)]'>
              {formattedTotalWoken}
            </div>
          </div>

          <div className='rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-3.5'>
            <div className='text-xs font-medium text-[var(--dl-ink-muted)]'>
              {t('stats.focusPreserved')}
            </div>
            <div className='dl-tabular-mono mt-1.5 text-xl font-bold tracking-tight text-[var(--dl-ink)]'>
              {focusLabel}
            </div>
          </div>

          <div className='rounded-xl border border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] p-3.5'>
            <div className='text-xs font-medium text-[var(--dl-ink-muted)]'>
              {t('stats.favoritePreset')}
            </div>
            <div className='mt-1.5 truncate text-[15px] font-semibold text-[var(--dl-ink)]'>
              {topPresetName}
            </div>
          </div>
        </div>
      )}

      {totalDelayed > 0 && (
        <p className='mt-3 text-xs leading-relaxed text-[var(--dl-ink-muted)]'>
          {t('stats.focusPreservedDescription')}
        </p>
      )}

      {showAnalyticsToggle && (
        <div className='mt-4 border-t border-[var(--dl-border)] pt-4'>
          <label
            htmlFor={toggleId}
            className='flex cursor-pointer items-center justify-between gap-4'
          >
            <div className='min-w-0'>
              <span className='block text-sm font-medium text-[var(--dl-ink)]'>
                {t('settings.analytics.enable')}
              </span>
              <span className='mt-0.5 block text-xs leading-relaxed text-[var(--dl-ink-muted)]'>
                {t('settings.analytics.description')}
              </span>
            </div>
            <span className='relative inline-flex shrink-0 items-center'>
              <input
                id={toggleId}
                type='checkbox'
                className='peer sr-only'
                checked={enabled}
                onChange={(e) => void handleToggleAnalytics(e.target.checked)}
                aria-label={t('settings.analytics.enable')}
              />
              <span className='h-6 w-10 rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-well)] transition-colors peer-checked:border-[var(--dl-ember)] peer-checked:bg-[var(--dl-ember)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--dl-ember)] peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[var(--dl-surface)]' />
              <span className='pointer-events-none absolute left-1 h-4 w-4 rounded-full bg-[var(--dl-surface)] shadow-sm transition-transform peer-checked:translate-x-4 peer-checked:bg-[var(--dl-ember-ink)]' />
            </span>
          </label>
        </div>
      )}
    </div>
  );
}

export default ProductivityStats;
