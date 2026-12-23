'use client';

import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { FRAME, LIST_ROW } from '@/components/common/message-list';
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
        <Skeleton className="h-72" />
      </LoadingState>
    );
  }
  if (query.isError) {
    return <AccountError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const homes = query.data.data.filter(({ leadCount, savedCount }) => leadCount + savedCount > 0);
  const all = serializeManaged(toPath(routes.manageHomes), {
    status: 'active',
    sort: 'messages',
    agent: agentId ?? null,
  });
  return (
    <section className={FRAME}>
      <div className="border-b border-border p-4 sm:px-5">
        <h2 className="text-h2">{t('overview.popular')}</h2>
        <p className="mt-1 text-small text-text-muted">
          {homes.length > 0 ? t('overview.popularHint') : t('overview.popularEmpty')}
        </p>
      </div>
      <ul>
        {homes.map((home) => (
          <li key={home.id} className={cn(LIST_ROW, 'py-3')}>
            <AppLink
              href={toPath(routes.listing(home))}
              className="relative font-medium break-words underline-offset-4 before:absolute before:inset-x-0 before:-inset-y-2.5 hover:underline"
            >
              {home.addressLine}
            </AppLink>
            <p className="mt-1 text-small text-text-muted">
              <span className={cn(home.leadCount > 0 && 'font-semibold text-text')}>
                {t('manage.leads', { count: home.leadCount })}
              </span>
              {` · ${t('manage.saves', { count: home.savedCount })} · ${home.city}, ${home.state}`}
            </p>
          </li>
        ))}
      </ul>
      <AppLink
        href={all}
        className="flex min-h-11 items-center border-t border-border px-4 text-small font-medium text-primary underline-offset-4 hover:underline sm:px-5"
      >
        {t('overview.allHomes')}
      </AppLink>
    </section>
  );
}
