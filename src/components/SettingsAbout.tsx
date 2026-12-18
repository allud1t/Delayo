import React from 'react';
import { useTranslation } from 'react-i18next';

import packageJson from '../../package.json';
import { PROJECT_LINKS } from '../utils/projectLinks';
import { ArrowUpRightIcon, DelayoMark } from './icons/DelayoIcons';

function SettingsAbout(): React.ReactElement {
  const { t } = useTranslation();

  const links = [
    {
      href: PROJECT_LINKS.repository,
      label: t('options.links.repository'),
      primary: true,
    },
    {
      href: PROJECT_LINKS.features,
      label: t('options.links.features'),
      primary: false,
    },
    {
      href: PROJECT_LINKS.issues,
      label: t('options.links.issues'),
      primary: false,
    },
  ];

  return (
    <section className='dl-card p-5'>
      <div className='flex items-start gap-3'>
        <DelayoMark size={34} className='mt-0.5 shrink-0' />
        <div className='min-w-0'>
          <div className='flex items-center gap-2'>
            <h3 className='font-display text-[17px] font-bold text-[var(--dl-ink)]'>
              {t('settings.about.title')}
            </h3>
            <span className='dl-tabular-mono rounded-md border border-[var(--dl-border)] bg-[var(--dl-well)] px-2 py-0.5 text-[11px] font-medium text-[var(--dl-ink-muted)]'>
              v{packageJson.version}
            </span>
          </div>
          <p className='mt-1.5 text-sm leading-relaxed text-[var(--dl-ink-secondary)]'>
            {t('settings.about.description')}
          </p>
        </div>
      </div>

      <div className='mt-4 space-y-2 border-t border-[var(--dl-border)] pt-4'>
        {links.map((item) => (
          <a
            key={item.href}
            href={item.href}
            target='_blank'
            rel='noopener noreferrer'
            className={`dl-focus group flex items-center justify-between rounded-xl border px-3.5 py-3 text-sm font-medium transition-colors ${
              item.primary
                ? 'border-[var(--dl-border-strong)] bg-[var(--dl-surface-elevated)] text-[var(--dl-ink)] hover:border-[var(--dl-ember)]'
                : 'border-[var(--dl-border)] bg-transparent text-[var(--dl-ink-secondary)] hover:bg-[var(--dl-well)] hover:text-[var(--dl-ink)]'
            }`}
          >
            <span>{item.label}</span>
            <span className='flex h-6 w-6 items-center justify-center rounded-full border border-[var(--dl-border)] text-[var(--dl-ink-muted)] transition-colors duration-150 group-hover:border-[var(--dl-ember)] group-hover:text-[var(--dl-ember-text)]'>
              <ArrowUpRightIcon size={13} />
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}

export default SettingsAbout;
