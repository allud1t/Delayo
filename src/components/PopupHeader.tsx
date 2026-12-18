import React from 'react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import useTheme from '../utils/useTheme';
import { formatCompactCount } from '../utils/presetFormatting';
import {
  ArrowLeftIcon,
  DelayoMark,
  MoonIcon,
  QueueIcon,
  SettingsIcon,
  SunIcon,
} from './icons/DelayoIcons';

interface PopupHeaderProps {
  title?: string;
  backTo?: string;
  delayedCount?: number;
  rightBadge?: string;
  rightAction?: React.ReactNode;
  showSettingsLink?: boolean;
  showQueueLink?: boolean;
}

function PopupHeader({
  title,
  backTo,
  delayedCount,
  rightBadge,
  rightAction,
  showSettingsLink = false,
  showQueueLink = false,
}: PopupHeaderProps): React.ReactElement {
  const { theme, toggleTheme } = useTheme();
  const { t } = useTranslation();

  return (
    <header className='flex items-center justify-between gap-2 pb-2.5'>
      <div className='flex min-w-0 items-center gap-2.5'>
        {backTo ? (
          <Link
            to={backTo}
            className='dl-icon-btn dl-focus shrink-0'
            aria-label={t('common.back')}
          >
            <ArrowLeftIcon size={16} />
          </Link>
        ) : (
          <DelayoMark size={34} className='shrink-0' />
        )}

        <h1
          className={`truncate font-display tracking-tight text-[var(--dl-ink)] ${
            backTo ? 'text-[17px] font-bold' : 'text-[19px] font-bold'
          }`}
        >
          {title ?? t('popup.title')}
        </h1>

        {!backTo && typeof delayedCount === 'number' && delayedCount > 0 && (
          <Link
            to='/manage-tabs'
            className='dl-focus inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] px-2 text-xs font-semibold text-[var(--dl-ink-secondary)] transition-colors hover:border-[var(--dl-ember)] hover:text-[var(--dl-ember-text)]'
            title={
              delayedCount > 999
                ? `${t('manageTabs.title')} (${delayedCount})`
                : t('manageTabs.title')
            }
            aria-label={`${delayedCount} ${delayedCount === 1 ? t('common.tabs.singular') : t('common.tabs')}`}
          >
            <span className='h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--dl-ember)]' />
            <span className='dl-tabular-mono'>{formatCompactCount(delayedCount)}</span>
          </Link>
        )}
      </div>

      <div className='flex shrink-0 items-center gap-1.5'>
        {rightAction}
        {rightBadge && (
          <span className='dl-tabular-mono rounded-full border border-[var(--dl-border)] bg-[var(--dl-surface)] px-3 py-1 text-xs font-medium text-[var(--dl-ink-secondary)]'>
            {rightBadge}
          </span>
        )}

        {showQueueLink && (
          <Link
            to='/manage-tabs'
            className='dl-icon-btn dl-focus relative'
            aria-label={t('popup.actions.manageTabs')}
            title={t('popup.actions.manageTabs')}
          >
            <QueueIcon size={16} />
            {typeof delayedCount === 'number' && delayedCount > 0 && (
              <span className='absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[var(--dl-ember)] ring-2 ring-[var(--dl-bg)]' />
            )}
          </Link>
        )}

        {showSettingsLink && (
          <Link
            to='/settings'
            className='dl-icon-btn dl-focus'
            aria-label={t('popup.actions.openSettings')}
            title={t('popup.actions.openSettings')}
          >
            <SettingsIcon size={16} />
          </Link>
        )}

        <button
          type='button'
          className='dl-icon-btn dl-focus'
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
          {theme === 'light' ? <MoonIcon size={15} /> : <SunIcon size={16} />}
        </button>
      </div>
    </header>
  );
}

export default PopupHeader;
