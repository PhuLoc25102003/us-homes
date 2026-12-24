'use client';

import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { ListPanel, PanelRow } from '@/components/common/list-panel';
import { LoadingState } from '@/components/common/state-views';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useManagedListings } from '../hooks';
import { popularHomesFilter, serializeManaged } from '../search-params';

/** Nhà đang bán được hỏi nhiều nhất. Có `agentId` thì chỉ nhà do người đó đứng tên. */
export function PopularHomes({ agentId }: { agentId?: string }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const query = useManagedListings(popularHomesFilter(agentId));
  if (query.isPending) {
    return (
      <LoadingState label={t('search.loading')}>
        <Skeleton className="h-96" />
      </LoadingState>
    );
  }
  if (query.isError) {
    return <AccountError error={query.error} onRetry={() => void query.refetch()} />;
  }
  // Hai số này chỉ `null` với nhà của đồng nghiệp, mà agent ở đây chỉ xem nhà của mình.
  const homes = query.data.data
    .map(({ leadCount, savedCount, ...home }) => ({
      ...home,
      leads: leadCount ?? 0,
      saves: savedCount ?? 0,
    }))
    .filter(({ leads, saves }) => leads + saves > 0);
  const all = serializeManaged(toPath(routes.manageHomes), {
    status: 'active',
    sort: 'messages',
    agent: agentId ?? null,
  });
  return (
    <ListPanel
      title={t('overview.popular')}
      hint={homes.length > 0 ? t('overview.popularHint') : t('overview.popularEmpty')}
      more={{ href: all, label: t('overview.allHomes') }}
    >
      {homes.map((home) => (
        <PanelRow key={home.id} href={toPath(routes.listing(home))} name={home.addressLine}>
          <p className="mt-1 text-small text-text-muted">
            <span className={cn(home.leads > 0 && 'font-semibold text-text')}>
              {t('manage.leads', { count: home.leads })}
            </span>
            {` · ${t('manage.saves', { count: home.saves })} · ${home.city}, ${home.state}`}
          </p>
        </PanelRow>
      ))}
    </ListPanel>
  );
}
