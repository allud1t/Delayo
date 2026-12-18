import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import useDelayedTabs from '@hooks/useDelayedTabs';
import DonationButton from '../../../components/DonationButton';
import LanguageSelector from '../../../components/LanguageSelector';
import PopupHeader from '../../../components/PopupHeader';
import ProductivityStats from '../../../components/ProductivityStats';
import SettingsAbout from '../../../components/SettingsAbout';
import DelaySettingsComponent from '../../options/DelaySettings';
import HistoryView from '../../options/HistoryView';

const SETTINGS_SECTIONS = ['general', 'history', 'stats', 'about'] as const;
type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

function SettingsView(): React.ReactElement {
  const { t } = useTranslation();
  const { delayedTabs, refresh, wakeDelayedTabs } = useDelayedTabs();
  const [activeSection, setActiveSection] =
    useState<SettingsSection>('general');
  const [hasOpenedHistory, setHasOpenedHistory] = useState(false);
  const tabRefs = useRef<Record<SettingsSection, HTMLButtonElement | null>>({
    general: null,
    history: null,
    stats: null,
    about: null,
  });

  const getSectionLabel = (section: SettingsSection): string => {
    switch (section) {
      case 'general':
        return t('settings.tabs.general');
      case 'history':
        return t('settings.tabs.history');
      case 'stats':
        return t('settings.tabs.stats');
      case 'about':
        return t('settings.tabs.about');
    }
  };

  const isSectionActive = (section: SettingsSection): boolean =>
    activeSection === section;

  const selectSection = (section: SettingsSection): void => {
    if (section === 'history') {
      setHasOpenedHistory(true);
    }
    setActiveSection(section);
  };

  const focusSection = (section: SettingsSection): void => {
    selectSection(section);
    tabRefs.current[section]?.focus();
  };

  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>
  ): void => {
    const currentIndex = SETTINGS_SECTIONS.indexOf(activeSection);
    if (currentIndex === -1) {
      return;
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const nextIndex = (currentIndex + 1) % SETTINGS_SECTIONS.length;
      focusSection(SETTINGS_SECTIONS[nextIndex]);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prevIndex =
        (currentIndex - 1 + SETTINGS_SECTIONS.length) %
        SETTINGS_SECTIONS.length;
      focusSection(SETTINGS_SECTIONS[prevIndex]);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusSection(SETTINGS_SECTIONS[0]);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusSection(SETTINGS_SECTIONS[SETTINGS_SECTIONS.length - 1]);
    }
  };

  return (
    <div className='dl-view-enter relative flex h-[560px] w-[600px] max-w-full flex-col overflow-hidden bg-[var(--dl-bg)] px-5 pb-3.5 pt-3.5'>
      <PopupHeader title={t('common.settings')} backTo='/' />

      {/* Segmented Navigation Track */}
      <div
        className='mb-3 grid shrink-0 grid-cols-4 gap-1 rounded-xl border border-[var(--dl-border)] bg-[var(--dl-well)] p-1'
        role='tablist'
        aria-label={t('settings.tabs.label')}
      >
        {SETTINGS_SECTIONS.map((section) => {
          const active = isSectionActive(section);
          const label = getSectionLabel(section);

          return (
            <button
              key={section}
              ref={(element) => {
                tabRefs.current[section] = element;
              }}
              type='button'
              role='tab'
              id={`settings-tab-${section}`}
              aria-controls={`settings-panel-${section}`}
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              className={`dl-focus h-9 truncate rounded-lg px-1.5 text-[12.5px] font-medium transition-colors duration-150 ${
                active
                  ? 'border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] font-semibold text-[var(--dl-ink)] shadow-sm'
                  : 'border border-transparent text-[var(--dl-ink-secondary)] hover:text-[var(--dl-ink)]'
              }`}
              onClick={() => selectSection(section)}
              onKeyDown={handleTabKeyDown}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className='relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain pr-1'>
        <section
          id='settings-panel-general'
          role='tabpanel'
          aria-labelledby='settings-tab-general'
          tabIndex={0}
          hidden={!isSectionActive('general')}
          className='space-y-3 pb-1'
        >
          <DelaySettingsComponent isPopup={true} />
          <p className='px-1 text-xs leading-relaxed text-[var(--dl-ink-muted)]'>
            {t('settings.saveDescription')}
          </p>

          <div className='dl-card p-4'>
            <h3 className='font-display text-[15px] font-bold text-[var(--dl-ink)]'>
              {t('settings.language')}
            </h3>
            <p className='mt-1 text-[13px] leading-relaxed text-[var(--dl-ink-secondary)]'>
              {t('settings.languageDescription')}
            </p>
            <label
              htmlFor='settings-language-select'
              className='mt-3 block text-xs font-semibold text-[var(--dl-ink-muted)]'
            >
              {t('settings.language')}
            </label>
            <LanguageSelector
              id='settings-language-select'
              className='mt-1.5 max-w-none'
            />
          </div>
        </section>

        <section
          id='settings-panel-history'
          role='tabpanel'
          aria-labelledby='settings-tab-history'
          tabIndex={0}
          hidden={!isSectionActive('history')}
          className='pb-1'
        >
          {(isSectionActive('history') || hasOpenedHistory) && (
            <HistoryView
              delayedTabs={delayedTabs}
              isPopup={true}
              onWakePending={async (tabId) => {
                await wakeDelayedTabs([tabId]);
                await refresh();
              }}
            />
          )}
        </section>

        <section
          id='settings-panel-stats'
          role='tabpanel'
          aria-labelledby='settings-tab-stats'
          tabIndex={0}
          hidden={!isSectionActive('stats')}
          className='pb-1'
        >
          <ProductivityStats showAnalyticsToggle={false} />
        </section>

        <section
          id='settings-panel-about'
          role='tabpanel'
          aria-labelledby='settings-tab-about'
          tabIndex={0}
          hidden={!isSectionActive('about')}
          className='pb-1'
        >
          <SettingsAbout />
        </section>
      </div>

      <div className='mt-3 flex shrink-0 justify-center border-t border-[var(--dl-border)] pt-3'>
        <DonationButton isCompact={true} />
      </div>
    </div>
  );
}

export default SettingsView;
