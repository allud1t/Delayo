import React from 'react';
import { useTranslation } from 'react-i18next';

interface ListPaginationFooterProps {
  shown: number;
  total: number;
  pageSize: number;
  onShowMore: () => void;
}

function ListPaginationFooter({
  shown,
  total,
  pageSize,
  onShowMore,
}: ListPaginationFooterProps): React.ReactElement | null {
  const { t } = useTranslation();
  const remaining = total - shown;

  if (remaining <= 0) {
    return null;
  }

  const nextBatch = Math.min(pageSize, remaining);

  return (
    <div className='flex flex-wrap items-center justify-between gap-2 border-t border-[var(--dl-border)] bg-[var(--dl-surface-elevated)] px-4 py-3'>
      <span className='dl-tabular-mono text-xs font-medium text-[var(--dl-ink-muted)]'>
        {t('history.showingCount', { shown, total })}
      </span>
      <button
        type='button'
        className='dl-focus inline-flex h-8 items-center rounded-full border border-[var(--dl-border-strong)] bg-[var(--dl-surface)] px-3.5 text-xs font-semibold text-[var(--dl-ink)] transition-colors duration-150 hover:border-[var(--dl-ember)] hover:text-[var(--dl-ember-text)]'
        onClick={onShowMore}
      >
        {t('history.showMore', { count: nextBatch })}
      </button>
    </div>
  );
}

export default ListPaginationFooter;
