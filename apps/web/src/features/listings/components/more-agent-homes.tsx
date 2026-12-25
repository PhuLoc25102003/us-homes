'use client';

import { useTranslation } from 'react-i18next';
import { LoadMore } from '@/components/common/load-more';
import { useMoreAgentHomes } from '../hooks';
import { ListingCard } from './listing-card';
import { ListingGrid } from './listing-grid';

/** Nhà sau trang đầu, nối tiếp dưới các nhà đã gom theo thành phố. */
export function MoreAgentHomes({ agentId, after }: { agentId: string; after: string }) {
  const { t } = useTranslation();
  const more = useMoreAgentHomes(agentId, after);
  const homes = more.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <div className="gutter flex flex-col gap-6">
      {homes.length > 0 ? (
        <ListingGrid>
          {homes.map((home) => (
            <li key={home.id}>
              <ListingCard listing={home} />
            </li>
          ))}
        </ListingGrid>
      ) : null}
      {more.isError && !more.isFetching ? (
        <p role="alert" className="self-center text-danger">
          {t('search.errorHint')}
        </p>
      ) : null}
      {!more.data || more.hasNextPage ? (
        <LoadMore
          isLoading={more.isFetching}
          isError={more.isError}
          onLoad={() => void more.fetchNextPage({ cancelRefetch: false })}
        >
          {t('search.loadMore')}
        </LoadMore>
      ) : null}
    </div>
  );
}
