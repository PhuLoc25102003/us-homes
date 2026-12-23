'use client';

import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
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
        <Button
          variant="secondary"
          loading={more.isFetching}
          onClick={() => void more.fetchNextPage()}
          className="self-center"
        >
          {t('search.loadMore')}
        </Button>
      ) : null}
    </div>
  );
}
