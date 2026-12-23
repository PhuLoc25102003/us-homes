'use client';

import { X } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { describeEach } from '../describe-filters';
import { useRelaxedFilters } from '../hooks';
import { NO_FILTERS, searchParsers, toFilters, withoutFilter } from '../search-params';

/** Không có nhà nào khớp: nói bỏ điều kiện nào thì có, kèm số nhà. */
export function EmptySearch() {
  const { t } = useTranslation();
  const [state, setState] = useQueryStates(searchParsers);
  const filters = toFilters(state);
  const { data: relaxed = [] } = useRelaxedFilters(filters, state.bbox);
  const labels = describeEach(t, filters);
  return (
    <EmptyState
      title={t('search.emptyTitle')}
      description={t(relaxed.length > 0 ? 'search.relaxHint' : 'search.emptyHint')}
      action={
        <div className="flex flex-wrap gap-2">
          {relaxed.map(({ filter, count }) => (
            <Button
              key={filter}
              variant="secondary"
              className="h-auto min-h-11 text-start whitespace-normal"
              onClick={() => void setState(withoutFilter(filter))}
            >
              <X aria-hidden className="size-4 shrink-0" />
              <span>
                <span className="sr-only">{t('search.relax')} </span>
                {labels[filter] || t('search.mapArea')}{' '}
                <span className="text-text-muted">({t('search.count', { count })})</span>
              </span>
            </Button>
          ))}
          <Button variant="ghost" onClick={() => void setState(NO_FILTERS)}>
            {t('filters.reset')}
          </Button>
        </div>
      }
    />
  );
}
