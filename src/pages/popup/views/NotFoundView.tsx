import React from 'react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import { ArrowLeftIcon, ClockIcon } from '../../../components/icons/DelayoIcons';
import PopupHeader from '../../../components/PopupHeader';

function NotFoundView(): React.ReactElement {
  const { t } = useTranslation();

  return (
    <div className='dl-view-enter w-[600px] max-w-full bg-[var(--dl-bg)] px-5 pb-4 pt-4'>
      <PopupHeader backTo='/' />

      <div className='dl-card flex flex-col items-center px-6 py-10 text-center'>
        <div className='mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--dl-border)] bg-[var(--dl-ember-soft)] text-[var(--dl-ember-text)]'>
          <ClockIcon size={22} />
        </div>
        <h2 className='font-display text-lg font-bold text-[var(--dl-ink)]'>
          {t('popup.notFound.title')}
        </h2>
        <p className='mt-1.5 max-w-[300px] text-[13px] leading-relaxed text-[var(--dl-ink-secondary)]'>
          {t('popup.notFound.description')}
        </p>
        <Link
          to='/'
          className='dl-focus mt-5 inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--dl-ember)] px-5 text-[13px] font-semibold text-[var(--dl-ember-ink)] transition-colors hover:bg-[var(--dl-ember-hover)]'
        >
          <ArrowLeftIcon size={14} />
          <span>{t('popup.notFound.backHome')}</span>
        </Link>
      </div>
    </div>
  );
}

export default NotFoundView;
