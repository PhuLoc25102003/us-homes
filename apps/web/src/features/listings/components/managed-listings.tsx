'use client';

import {
  LISTING_STATUSES,
  MANAGED_SORTS,
  MANAGED_STATUSES,
  type ManagedListing,
} from '@homes/shared';
import { Plus } from 'lucide-react';
import Image from 'next/image';
import { useQueryStates } from 'nuqs';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { ChipFilter } from '@/components/common/link-filter';
import { ListToolbar } from '@/components/common/list-toolbar';
import { LocalTime } from '@/components/common/local-time';
import { Pagination } from '@/components/common/pagination';
import { EmptyState, LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useAssigneeOptions } from '@/lib/use-assignees';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatUsd } from '@/lib/utils';
import { useManagedListings } from '../hooks';
import {
  agentHomesFilter,
  managedParsers,
  serializeManaged,
  toManagedFilter,
  type ManagedState,
} from '../search-params';
import { ListingStatus } from './listing-status';
import { RemoveListing } from './remove-listing';
import { RestoreListing } from './restore-listing';

const ROW =
  'grid grid-cols-[6.5rem_minmax(0,1fr)] items-start gap-x-4 gap-y-2 border-b border-border py-4 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-center sm:gap-x-6';

export function ManagedListingsSkeleton() {
  const { t } = useTranslation();
  return (
    <LoadingState label={t('search.loading')}>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} aria-hidden className={ROW}>
          <Skeleton className="aspect-[3/2] w-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      ))}
    </LoadingState>
  );
}

function ManagedRow({ listing, from }: { listing: ManagedListing; from?: ManagedState }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const { addressLine, city, state, postalCode } = listing;
  return (
    <li className={ROW}>
      <div className="relative aspect-[3/2] overflow-hidden rounded-md bg-surface-muted">
        {listing.coverPhotoUrl ? (
          <Image src={listing.coverPhotoUrl} alt="" fill sizes="144px" className="object-cover" />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-small text-text-muted">
            {t('listing.noPhoto')}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-col items-start gap-1">
        {/* `before` nới vùng bấm cho đủ 44 px mà không đẩy các dòng ra xa. */}
        {listing.removedAt ? (
          <p className="text-h3 font-semibold break-words">{addressLine}</p>
        ) : (
          <AppLink
            href={toPath(routes.listing(listing))}
            className="relative text-h3 font-semibold break-words underline-offset-4 before:absolute before:inset-x-0 before:-inset-y-2.5 hover:underline"
          >
            {addressLine}
          </AppLink>
        )}
        <p className="text-small text-text-muted">{`${city}, ${state} ${postalCode}`}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="font-medium">{formatUsd(listing.priceUsd)}</p>
          {listing.removedAt ? (
            <p className="text-small text-text-muted">
              {t('manage.removedOn')} <LocalTime value={listing.removedAt} dateOnly />
            </p>
          ) : (
            <ListingStatus status={listing.status} />
          )}
        </div>
        <p className="text-small text-text-muted">
          {[
            t('manage.leads', { count: listing.leadCount }),
            t('manage.saves', { count: listing.savedCount }),
            listing.agentName
              ? t('manage.agent', { name: listing.agentName })
              : t('manage.noAgent'),
          ].join(' · ')}
        </p>
      </div>
      {listing.canEdit && listing.removedAt ? (
        <div className="col-start-2 sm:col-start-3">
          <RestoreListing listing={listing} />
        </div>
      ) : null}
      {listing.canEdit && !listing.removedAt ? (
        <div className="col-start-2 flex gap-2 sm:col-start-3">
          <Button asChild variant="secondary">
            <AppLink
              href={serializeManaged(toPath(routes.editHome(listing.id)), from ?? {})}
              aria-label={t('manage.editHome', { address: addressLine })}
            >
              {t('manage.edit')}
            </AppLink>
          </Button>
          <RemoveListing listing={listing} />
        </div>
      ) : null}
    </li>
  );
}

interface HomesPageProps {
  query: ReturnType<typeof useManagedListings>;
  onPage: (page: number) => void;
  empty: ReactNode;
  from?: ManagedState;
}

/** Một trang nhà, đủ 4 trạng thái. */
function HomesPage({ query, onPage, empty, from }: HomesPageProps) {
  if (query.isPending) return <ManagedListingsSkeleton />;
  if (query.isError) {
    return <AccountError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const { data: homes, meta } = query.data;
  if (homes.length === 0) return empty;
  return (
    <>
      <ul
        aria-busy={query.isPlaceholderData}
        className={cn(
          'border-t border-border transition-opacity',
          query.isPlaceholderData && 'opacity-60',
        )}
      >
        {homes.map((home) => (
          <ManagedRow key={home.id} listing={home} from={from} />
        ))}
      </ul>
      <Pagination meta={meta} onPage={onPage} />
    </>
  );
}

interface Viewer {
  id: string;
  /** Quản lý lọc theo từng người; agent chỉ chọn nhà của mình hay của cả công ty. */
  canAssign: boolean;
}

/** Nhà của công ty. Từ khoá, bộ lọc và số trang nằm trên URL. */
export function ManagedListings({ viewer }: { viewer: Viewer }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const [state, setState] = useQueryStates(managedParsers);
  const query = useManagedListings(toManagedFilter(state));
  const people = useAssigneeOptions({ enabled: viewer.canAssign });
  // Đổi điều kiện thì về trang đầu.
  const filter = (next: Partial<ManagedState>) => void setState({ ...next, page: null });
  const { text, status, agent, sort } = state;
  const isFiltered = Boolean(text || status || agent);
  const counts = query.data?.meta.statusCounts;

  return (
    <div className="flex flex-col gap-4">
      {/* Không mở được trang thì cũng không có gì để lọc hay thêm. */}
      {query.isError ? null : (
        <>
          <ListToolbar
            search={{
              label: t('manage.search'),
              value: text,
              onCommit: (value) => filter({ text: value }),
            }}
            filters={[
              // Chưa đọc được tài khoản (API vừa lỗi) thì chưa biết ai là "tôi".
              ...(viewer.id
                ? [
                    {
                      label: t('assign.homeAgent'),
                      value: agent ?? '',
                      onChange: (value: string) => filter({ agent: value || null }),
                      options: viewer.canAssign
                        ? people
                        : [
                            { value: '', label: t('manage.allHomes') },
                            { value: viewer.id, label: t('manage.myHomes') },
                          ],
                    },
                  ]
                : []),
              {
                label: t('manage.sort'),
                value: sort,
                onChange: (value) =>
                  filter({ sort: MANAGED_SORTS.find((item) => item === value) ?? 'newest' }),
                options: MANAGED_SORTS.map((value) => ({
                  value,
                  label: t(`manage.sorts.${value}`),
                })),
              },
            ]}
            action={
              <Button asChild className="max-sm:w-full">
                <AppLink href={toPath(routes.newHome)}>
                  <Plus aria-hidden className="size-5" />
                  {t('manage.add')}
                </AppLink>
              </Button>
            }
          />
          <ChipFilter
            label={t('manage.status')}
            value={status}
            onChange={(value) => filter({ status: value })}
            options={[
              {
                value: null,
                label: t('manage.allStatuses'),
                count:
                  counts && LISTING_STATUSES.reduce((sum, item) => sum + (counts[item] ?? 0), 0),
              },
              ...MANAGED_STATUSES.map((value) => ({
                value,
                label: t(value === 'removed' ? 'manage.removedTab' : `listing.status.${value}`),
                count: counts?.[value],
              })),
            ]}
          />
        </>
      )}
      <HomesPage
        query={query}
        from={state}
        onPage={(page) => void setState({ page }, { history: 'push', scroll: true })}
        empty={
          status === 'removed' && !text && !agent ? (
            <EmptyState
              title={t('manage.noneRemovedTitle')}
              description={t('manage.noneRemovedHint')}
            />
          ) : isFiltered ? (
            <EmptyState
              title={t('manage.noMatchTitle')}
              description={t('manage.noMatchHint')}
              action={
                <Button
                  variant="secondary"
                  onClick={() => filter({ text: '', status: null, agent: null })}
                >
                  {t('manage.showAll')}
                </Button>
              }
            />
          ) : (
            <EmptyState title={t('manage.emptyTitle')} description={t('manage.emptyHint')} />
          )
        }
      />
    </div>
  );
}

/** Nhà do một người đứng tên, ở trang chi tiết của họ. */
export function AgentHomes({ agentId }: { agentId: string }) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  return (
    <div className="flex flex-col gap-4">
      <HomesPage
        query={useManagedListings(agentHomesFilter(agentId, page))}
        onPage={setPage}
        empty={<p className="text-text-muted">{t('users.noHomes')}</p>}
      />
    </div>
  );
}
