import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { TabSelectionMode } from '@types';
import {
  extractTabDomain,
  formatCompactCount,
  isRenderableFaviconUrl,
} from '../utils/presetFormatting';
import { GlobeIcon } from './icons/DelayoIcons';

interface TabScopeCardProps {
  selectedMode: TabSelectionMode;
  activeTab: chrome.tabs.Tab | null;
  highlightedCount: number;
  windowCount: number;
  compact?: boolean;
}

function TabScopeCard({
  selectedMode,
  activeTab,
  highlightedCount,
  windowCount,
  compact = false,
}: TabScopeCardProps): React.ReactElement {
  const { t } = useTranslation();
  const [faviconFailed, setFaviconFailed] = useState(false);

  const domain = extractTabDomain(activeTab?.url);
  const showFavicon =
    isRenderableFaviconUrl(activeTab?.favIconUrl) && !faviconFailed;

  return (
    <div
      className={`dl-card flex items-center gap-3 px-3.5 ${
        compact ? 'py-1.5' : 'py-2'
      }`}
    >
      {selectedMode === 'active' && activeTab ? (
        <>
          <div className='flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--dl-border)] bg-[var(--dl-well)]'>
            {showFavicon ? (
              <img
                src={activeTab.favIconUrl}
                alt={t('common.faviconAlt')}
                width={16}
                height={16}
                className='h-4 w-4 rounded-[2px] object-contain'
                onError={() => setFaviconFailed(true)}
              />
            ) : (
              <GlobeIcon size={14} className='text-[var(--dl-ink-muted)]' />
            )}
          </div>
          <div className='min-w-0 flex-1'>
            <div className='truncate text-sm font-medium leading-tight text-[var(--dl-ink)]'>
              {activeTab.title || t('manageTabs.untitledTab')}
            </div>
            {!compact && domain && (
              <div className='truncate pt-0.5 text-xs leading-tight text-[var(--dl-ink-muted)]'>
                {domain}
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <div className='flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md border border-[var(--dl-border)] bg-[var(--dl-ember-soft)] px-1'>
            <span className='dl-tabular-mono whitespace-nowrap text-xs font-semibold text-[var(--dl-ember-text)]'>
              {formatCompactCount(
                selectedMode === 'highlighted' ? highlightedCount : windowCount,
                99
              )}
            </span>
          </div>
          <div className='min-w-0 flex-1 truncate text-sm font-medium text-[var(--dl-ink)]'>
            {selectedMode === 'highlighted' ? (
              <>
                {highlightedCount}{' '}
                {highlightedCount === 1
                  ? t('common.tabs.singular')
                  : t('common.tabs')}{' '}
                {t('popup.selected')}
              </>
            ) : (
              <>
                {windowCount}{' '}
                {windowCount === 1
                  ? t('common.tabs.singular')
                  : t('common.tabs')}{' '}
                {t('popup.inWindow')}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default TabScopeCard;
