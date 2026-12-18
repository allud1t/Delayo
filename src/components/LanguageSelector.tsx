import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { SUPPORTED_LANGUAGES, SupportedLanguage } from '@types';
import {
  normalizeLanguageCode,
  setSavedLanguage,
} from '@utils/extensionStorage';
import { ChevronDownIcon, GlobeIcon } from './icons/DelayoIcons';

interface LanguageSelectorProps {
  id?: string;
  className?: string;
}

function LanguageSelector({
  id,
  className = '',
}: LanguageSelectorProps): React.ReactElement {
  const { i18n, t } = useTranslation();
  const generatedId = useId();
  const currentLanguage =
    normalizeLanguageCode(i18n.language) ?? SUPPORTED_LANGUAGES[0];
  const selectId = id ?? generatedId;

  const changeLanguage = (
    event: React.ChangeEvent<HTMLSelectElement>
  ): void => {
    const nextLanguage = event.target.value as SupportedLanguage;
    void i18n.changeLanguage(nextLanguage);
    void setSavedLanguage(nextLanguage);
  };

  return (
    <div className={`relative w-full max-w-xs ${className}`}>
      <span className='pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dl-ink-muted)]'>
        <GlobeIcon size={15} />
      </span>
      <select
        id={selectId}
        className='dl-focus h-10 w-full cursor-pointer appearance-none rounded-xl border border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] pl-9 pr-9 text-[13px] font-medium text-[var(--dl-ink)] transition-colors hover:bg-[var(--dl-well)]'
        name='language'
        value={currentLanguage}
        onChange={changeLanguage}
        aria-label={t('settings.language')}
        autoComplete='off'
      >
        <option value='en'>{t('common.languages.en')}</option>
        <option value='pt'>{t('common.languages.pt')}</option>
        <option value='es'>{t('common.languages.es')}</option>
      </select>
      <span className='pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--dl-ink-muted)]'>
        <ChevronDownIcon size={15} />
      </span>
    </div>
  );
}

export default LanguageSelector;
