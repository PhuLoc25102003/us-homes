'use client';

import {
  HOME_NEEDS,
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
import { FRAME, LIST_ROW } from '@/components/common/frame';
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
  EVERYONE,
  managedParsers,
  serializeManaged,
  toManagedFilter,
  type ManagedState,
} from '../search-params';
import { BulkBar } from './bulk-bar';
import { HomesCsv } from './homes-csv';
import { ListingStatus } from './listing-status';
import { QuickEdit } from './quick-edit';
import { RemoveListing } from './remove-listing';
import { RestoreListing } from './restore-listing';

const ROW = cn(
  LIST_ROW,
  'grid grid-cols-[6.5rem_minmax(0,1fr)] items-start gap-x-4 gap-y-2 py-4 transition-colors hover:bg-surface-muted/50 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:gap-x-6 @4xl:grid-cols-[9rem_minmax(0,1fr)_9rem_auto] @4xl:items-center',
);

const ACTIONS =
  'col-start-2 sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:self-center @4xl:col-start-4 @4xl:row-span-1';

export function ManagedListingsSkeleton() {
  const { t } = useTranslation();
  return (
    <LoadingState label={t('search.loading')}>
      <div aria-hidden className={cn(FRAME, '@container')}>
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className={ROW}>
            <Skeleton className="aspect-[3/2] w-full" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-6 w-1/3" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
        ))}
      </div>
    </LoadingState>
  );
}

interface RowProps {
  listing: ManagedListing;
  from?: ManagedState;
  /** Chọn để sửa nhiều nhà một lần. Không có thì dòng không có ô chọn. */
  selection?: Selection;
}

interface Selection {
  ids: string[];
  onChange: (ids: string[]) => void;
}

const canSelect = ({ canEdit, removedAt }: ManagedListing) => canEdit && !removedAt;
const toggled = (ids: string[], id: string) =>
  ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id];

function ManagedRow({ listing, from, selection }: RowProps) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const { addressLine, city, state, postalCode } = listing;
  return (
    <li className={ROW}>
      <div className="relative row-span-3 aspect-[3/2] overflow-hidden rounded-md bg-surface-muted sm:row-span-2 @4xl:row-span-1">
        {listing.coverPhotoUrl ? (
          <Image src={listing.coverPhotoUrl} alt="" fill sizes="144px" className="object-cover" />
        ) : (
          <span className="absolute inset-x-0 bottom-2 text-center text-small text-text-muted">
            {t('listing.noPhoto')}
          </span>
        )}
        {selection && canSelect(listing) ? (
          <label className="absolute start-0 top-0 grid size-11 cursor-pointer place-items-center">
            <span className="sr-only">{t('bulk.select', { address: addressLine })}</span>
            <span className="grid rounded-sm bg-surface p-0.5 shadow-md">
              <input
                type="checkbox"
                className="size-5"
                checked={selection.ids.includes(listing.id)}
                onChange={() => selection.onChange(toggled(selection.ids, listing.id))}
              />
            </span>
          </label>
        ) : null}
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
        <p className="text-small text-text-muted">
          {/* Nhà có khách hỏi thì nổi lên giữa những nhà chưa có. */}
          {listing.leadCount === null || listing.savedCount === null ? null : (
            <>
              <span className={cn(listing.leadCount > 0 && 'font-medium text-primary')}>
                {t('manage.leads', { count: listing.leadCount })}
              </span>
              {` · ${t('manage.saves', { count: listing.savedCount })} · `}
            </>
          )}
          {listing.agentName ? t('manage.agent', { name: listing.agentName }) : t('manage.noAgent')}
        </p>
      </div>
      <div className="col-start-2 flex flex-wrap items-center gap-x-3 gap-y-1 @4xl:col-start-3 @4xl:flex-col @4xl:items-start">
        {canSelect(listing) ? (
          <QuickEdit listing={listing} />
        ) : (
          <>
            <p className="text-h3 font-semibold tracking-tight">{formatUsd(listing.priceUsd)}</p>
            {listing.removedAt ? (
              <p className="text-small text-text-muted">
                {t('manage.removedOn')} <LocalTime value={listing.removedAt} dateOnly />
              </p>
            ) : (
              <ListingStatus status={listing.status} />
            )}
          </>
        )}
      </div>
      {listing.canEdit && listing.removedAt ? (
        <div className={ACTIONS}>
          <RestoreListing listing={listing} />
        </div>
      ) : null}
      {listing.canEdit && !listing.removedAt ? (
        <div className={cn(ACTIONS, 'flex gap-2')}>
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
  selection?: Selection;
}

/** Một trang nhà, đủ 4 trạng thái. */
function HomesPage({ query, onPage, empty, from, selection }: HomesPageProps) {
  const { t } = useTranslation();
  if (query.isPending) return <ManagedListingsSkeleton />;
  if (query.isError) {
    return <AccountError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const { data: homes, meta } = query.data;
  if (homes.length === 0) return empty;
  const selectable = homes.filter(canSelect).map((home) => home.id);
  const isAll = selectable.every((id) => selection?.ids.includes(id));
  return (
    <>
      {selection && selectable.length > 1 ? (
        <label className="-mb-2 flex min-h-11 cursor-pointer items-center gap-3 self-start pe-2">
          <input
            type="checkbox"
            className="size-5"
            checked={isAll}
            onChange={() => selection.onChange(isAll ? [] : selectable)}
          />
          {t('bulk.selectPage', { count: selectable.length })}
        </label>
      ) : null}
      <ul
        aria-busy={query.isPlaceholderData}
        className={cn(
          FRAME,
          '@container transition-opacity',
          query.isPlaceholderData && 'opacity-60',
        )}
      >
        {homes.map((home) => (
          <ManagedRow key={home.id} listing={home} from={from} selection={selection} />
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
  // Agent vào là thấy nhà mình bán; nhà của đồng nghiệp chỉ để xem, khi chọn mới hiện.
  const mineId = viewer.canAssign ? undefined : viewer.id || undefined;
  const listFilter = toManagedFilter(state, mineId);
  const query = useManagedListings(listFilter);
  // Đổi trang hay bộ lọc thì bỏ chọn: không ai nhớ mình đã chọn gì ở chỗ không còn thấy.
  const listKey = serializeManaged(state);
  const [selected, setSelected] = useState<{ listKey: string; ids: string[] } | null>(null);
  const selectedIds = selected?.listKey === listKey ? selected.ids : [];
  const selectedHomes = query.isPlaceholderData
    ? []
    : (query.data?.data ?? []).filter((home) => canSelect(home) && selectedIds.includes(home.id));
  const people = useAssigneeOptions({ enabled: viewer.canAssign });
  // Đổi điều kiện thì về trang đầu.
  const filter = (next: Partial<ManagedState>) => void setState({ ...next, page: null });
  const { text, status, agent, needs, sort } = state;
  const isFiltered = Boolean(text || status || agent || needs);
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
                      value: agent === mineId ? '' : (agent ?? ''),
                      onChange: (value: string) => filter({ agent: value || null }),
                      options: viewer.canAssign
                        ? people
                        : [
                            { value: '', label: t('manage.myHomes') },
                            { value: EVERYONE, label: t('manage.allHomes') },
                          ],
                    },
                  ]
                : []),
              {
                label: t('needs.label'),
                value: needs ?? '',
                onChange: (value) =>
                  filter({ needs: HOME_NEEDS.find((item) => item === value) ?? null }),
                options: [
                  { value: '', label: t('needs.any') },
                  ...HOME_NEEDS.map((value) => ({ value, label: t(`needs.${value}`) })),
                ],
              },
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
              <div className="flex flex-wrap gap-2 *:max-sm:flex-auto">
                <HomesCsv
                  viewer={viewer}
                  filter={listFilter}
                  total={query.data?.meta.total ?? 0}
                  onShowNoPhotos={() =>
                    void setState({
                      text: null,
                      status: null,
                      agent: null,
                      needs: 'photos',
                      sort: null,
                      page: null,
                    })
                  }
                />
                <Button asChild>
                  <AppLink href={toPath(routes.newHome)}>
                    <Plus aria-hidden className="size-5" />
                    {t('manage.add')}
                  </AppLink>
                </Button>
              </div>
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
        selection={{
          ids: selectedHomes.map((home) => home.id),
          onChange: (ids) => setSelected({ listKey, ids }),
        }}
        onPage={(page) => void setState({ page }, { history: 'push', scroll: true })}
        empty={
          needs && !text && !agent && !status ? (
            <EmptyState title={t('needs.noneTitle')} description={t('needs.noneHint')} />
          ) : status === 'removed' && !text && !agent && !needs ? (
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
                  onClick={() => filter({ text: '', status: null, agent: null, needs: null })}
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
      {selectedHomes.length > 0 ? (
        <BulkBar
          homes={selectedHomes}
          canAssign={viewer.canAssign}
          onClear={() => setSelected(null)}
        />
      ) : null}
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
