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
import { FRAME, LIST_ROW, TABLE_HEAD } from '@/components/common/frame';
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

/**
 * Đủ rộng thì là bảng: ô chọn, ảnh, nhà, agent, lời nhắn, lượt lưu, giá và trạng thái, nút. Mọi dòng dùng chung
 * lưới của khung (`subgrid`) nên cột luôn thẳng, chữ dài ngắn thế nào cũng vậy. Hẹp hơn thì mỗi nhà là một thẻ.
 */
const TABLE =
  '@5xl:grid @5xl:grid-cols-[auto_5.5rem_minmax(12rem,1fr)_minmax(auto,12rem)_auto_auto_auto_auto] @5xl:gap-x-5';
const TABLE_ROW = '@5xl:col-span-full @5xl:grid @5xl:grid-cols-subgrid @5xl:items-center';

const ROW = cn(
  LIST_ROW,
  'relative grid grid-cols-[6.5rem_minmax(0,1fr)] items-start gap-x-4 gap-y-2 py-4 transition-colors hover:bg-surface-muted/50 sm:grid-cols-[9rem_minmax(0,1fr)_auto] @max-5xl:sm:gap-x-6 @5xl:gap-x-5 @5xl:py-2.5',
  TABLE_ROW,
);

const ACTIONS =
  'col-start-2 sm:col-start-3 sm:row-start-1 sm:row-end-4 sm:self-center @5xl:col-start-8 @5xl:row-end-2 @5xl:justify-self-end';

export function ManagedListingsSkeleton() {
  const { t } = useTranslation();
  return (
    <LoadingState label={t('search.loading')}>
      <div aria-hidden className={FRAME}>
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className={cn(LIST_ROW, 'grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-4 py-4')}
          >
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

/** Một con số trong bảng. Thẻ của màn hẹp và trình đọc màn hình không có tên cột nên đọc cả câu. */
function CountCell({ value, text }: { value: number; text: string }) {
  return (
    <p className={cn('text-small @5xl:text-end', value > 0 ? 'text-primary' : 'text-text-muted')}>
      <span className={cn('@5xl:sr-only', value > 0 && 'font-medium')}>{text}</span>
      <span
        aria-hidden
        className={cn('hidden text-body tabular-nums @5xl:inline', value > 0 && 'font-semibold')}
      >
        {value}
      </span>
    </p>
  );
}

function ManagedRow({ listing, from, selection }: RowProps) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const { addressLine, city, state, postalCode, leadCount, savedCount, agentName } = listing;
  const isSelected = selection?.ids.includes(listing.id) ?? false;
  return (
    <li className={cn(ROW, isSelected && 'bg-primary-soft/50')}>
      <div className="relative col-start-1 row-start-1 row-end-4 aspect-[3/2] overflow-hidden rounded-md bg-surface-muted @5xl:col-start-2 @5xl:row-end-2">
        {listing.coverPhotoUrl ? (
          <Image src={listing.coverPhotoUrl} alt="" fill sizes="144px" className="object-cover" />
        ) : (
          <span className="absolute inset-x-0 bottom-2 text-center text-small text-text-muted">
            {t('listing.noPhoto')}
          </span>
        )}
      </div>
      {selection && canSelect(listing) ? (
        // Thẻ thì nằm trên góc ảnh; bảng thì có cột riêng.
        <label className="relative col-start-1 row-start-1 grid size-11 cursor-pointer place-items-center @5xl:-mx-3">
          <span className="sr-only">{t('bulk.select', { address: addressLine })}</span>
          <span className="grid rounded-sm bg-surface p-0.5 shadow-md @5xl:bg-transparent @5xl:p-0 @5xl:shadow-none">
            <input
              type="checkbox"
              className="size-5"
              checked={isSelected}
              onChange={() => selection.onChange(toggled(selection.ids, listing.id))}
            />
          </span>
        </label>
      ) : null}
      <div className="col-start-2 row-start-1 flex min-w-0 flex-col items-start gap-1 @5xl:col-start-3 @5xl:gap-0">
        {/* `before` nới vùng bấm cho đủ 44 px mà không đẩy các dòng ra xa. */}
        {listing.removedAt ? (
          <p className="text-h3 font-semibold break-words @5xl:text-body">{addressLine}</p>
        ) : (
          <AppLink
            href={toPath(routes.listing(listing))}
            className="relative text-h3 font-semibold break-words underline-offset-4 before:absolute before:inset-x-0 before:-inset-y-2.5 hover:underline @5xl:text-body"
          >
            {addressLine}
          </AppLink>
        )}
        <p className="text-small text-text-muted">{`${city}, ${state} ${postalCode}`}</p>
      </div>
      {/* Thẻ: một dòng phụ. Bảng: `contents` nên mỗi phần thành một ô của lưới. */}
      <div className="col-start-2 flex flex-wrap items-center gap-x-4 gap-y-1 @5xl:contents">
        <p className="min-w-0 text-small break-words text-text-muted @5xl:col-start-4 @5xl:row-start-1">
          <span className="@5xl:sr-only">
            {agentName ? t('manage.agent', { name: agentName }) : t('manage.noAgent')}
          </span>
          <span aria-hidden className="hidden @5xl:inline">
            {agentName ?? t('manage.noAgent')}
          </span>
        </p>
        {/* Chỉ biết hai số này với nhà của mình. Nhà có khách hỏi thì nổi lên giữa những nhà chưa có. */}
        {leadCount === null || savedCount === null ? null : (
          <>
            <div className="@5xl:col-start-5 @5xl:row-start-1">
              <CountCell value={leadCount} text={t('manage.leads', { count: leadCount })} />
            </div>
            <div className="@5xl:col-start-6 @5xl:row-start-1">
              <CountCell value={savedCount} text={t('manage.saves', { count: savedCount })} />
            </div>
          </>
        )}
      </div>
      <div className="col-start-2 flex flex-wrap items-center gap-x-3 gap-y-1 @5xl:col-start-7 @5xl:row-start-1">
        {canSelect(listing) ? (
          <QuickEdit listing={listing} />
        ) : (
          <>
            <p className="text-h3 font-semibold tracking-tight @5xl:min-w-24 @5xl:text-body">
              {formatUsd(listing.priceUsd)}
            </p>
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
        <div className={cn(ACTIONS, 'flex gap-1')}>
          <Button asChild variant="secondary" className="@5xl:border-border">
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
  const selectAll =
    selection && selectable.length > 1 ? (
      <input
        type="checkbox"
        className="size-5 shrink-0"
        aria-label={t('bulk.selectPage', { count: selectable.length })}
        checked={isAll}
        onChange={() => selection.onChange(isAll ? [] : selectable)}
      />
    ) : null;
  return (
    <>
      <div
        aria-busy={query.isPlaceholderData}
        className={cn(
          FRAME,
          '@container transition-opacity',
          query.isPlaceholderData && 'opacity-60',
        )}
      >
        <div className={TABLE}>
          {/* Tên cột. Trình đọc màn hình đã nghe đủ câu ở từng dòng nên chỉ cần ô chọn hết. */}
          <div className={cn(TABLE_HEAD, 'hidden min-h-11', TABLE_ROW)}>
            <label className="col-start-1 -mx-3 -my-2.5 grid size-11 cursor-pointer place-items-center">
              {selectAll}
            </label>
            <span aria-hidden className="col-span-2 col-start-2">
              {t('manage.colHome')}
            </span>
            <span aria-hidden>{t('assign.homeAgent')}</span>
            <span aria-hidden className="text-end">
              {t('manage.colMessages')}
            </span>
            <span aria-hidden className="text-end">
              {t('manage.colSaves')}
            </span>
            <span aria-hidden>{t('manage.colPrice')}</span>
          </div>
          {selection && selectable.length > 1 ? (
            <label
              className={cn(
                TABLE_HEAD,
                'flex min-h-12 cursor-pointer items-center gap-3 @5xl:hidden',
              )}
            >
              {selectAll}
              <span aria-hidden>{t('bulk.selectPage', { count: selectable.length })}</span>
            </label>
          ) : null}
          <ul className={TABLE_ROW}>
            {homes.map((home) => (
              <ManagedRow key={home.id} listing={home} from={from} selection={selection} />
            ))}
          </ul>
        </div>
      </div>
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
