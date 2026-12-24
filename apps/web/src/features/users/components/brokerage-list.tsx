'use client';

import { ChevronRight } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { ListToolbar } from '@/components/common/list-toolbar';
import { FRAME } from '@/components/common/frame';
import { MessageItem, MessageListSkeleton } from '@/components/common/message-list';
import { Pagination } from '@/components/common/pagination';
import { Initials } from '@/components/common/person';
import { EmptyState } from '@/components/common/state-views';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useBrokerageSizes } from '../hooks';
import { brokerageParsers, toBrokerageFilter } from '../search-params';

/** Mọi công ty, nhiều nhà đang bán nhất đứng đầu. Bấm một công ty thì thấy người của họ. */
export function BrokerageList() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const [state, setState] = useQueryStates(brokerageParsers);
  const query = useBrokerageSizes(toBrokerageFilter(state));
  if (query.isPending) return <MessageListSkeleton label={t('brokerages.loading')} />;
  if (query.isError) {
    return <AccountError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const { data: brokerages, meta } = query.data;
  return (
    <div className="flex flex-col gap-4">
      <ListToolbar
        search={{
          label: t('brokerages.search'),
          value: state.text,
          onCommit: (text) => void setState({ text: text || null, page: null }),
        }}
      />
      {brokerages.length === 0 ? (
        <EmptyState title={t('brokerages.emptyTitle')} description={t('brokerages.emptyHint')} />
      ) : (
        <>
          <ul
            aria-busy={query.isPlaceholderData}
            className={cn(FRAME, 'transition-opacity', query.isPlaceholderData && 'opacity-60')}
          >
            {brokerages.map(({ id, name, staff, homesForSale }) => (
              <MessageItem
                key={id}
                className="relative py-3 transition-colors hover:bg-surface-muted/50"
              >
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4">
                  <Initials name={name} />
                  <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4">
                    <h2 className="text-h3 font-semibold break-words">
                      <AppLink
                        href={`${toPath(routes.users)}?company=${encodeURIComponent(id)}`}
                        // Cả dòng là vùng bấm.
                        className="underline-offset-4 before:absolute before:inset-0 hover:underline"
                      >
                        {name}
                      </AppLink>
                    </h2>
                    <p className="text-small text-text-muted">
                      {`${t('brokerages.homes', { count: homesForSale })} · ${t('brokerages.people', { count: staff })}`}
                    </p>
                  </div>
                  <ChevronRight aria-hidden className="size-5 text-text-muted" />
                </div>
              </MessageItem>
            ))}
          </ul>
          <Pagination
            meta={meta}
            onPage={(page) => void setState({ page }, { history: 'push', scroll: true })}
          />
        </>
      )}
    </div>
  );
}
