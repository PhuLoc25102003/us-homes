'use client';

import {
  ACTIVITY_ACTIONS,
  ACTIVITY_DAYS,
  ACTIVITY_FILTERS,
  ACTIVITY_TYPES,
  IMPORTANT_ACTIONS,
  knownFeatures,
  leadStatusSchema,
  LISTING_STATUSES,
  PROPERTY_TYPES,
  roleSchema,
  roomKindSchema,
  type Activity,
  type ActivityChange,
  type ActivityType,
} from '@homes/shared';
import { Eye, House, MessageSquare, UserCog, Users, type LucideIcon } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { FRAME } from '@/components/common/frame';
import { ChipFilter } from '@/components/common/link-filter';
import { ListToolbar } from '@/components/common/list-toolbar';
import { LocalTime } from '@/components/common/local-time';
import { MessageItem, MessageList, MessageListSkeleton } from '@/components/common/message-list';
import { Pagination } from '@/components/common/pagination';
import { EmptyState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { dayOfDate, formatDay, formatFullDay } from '@/lib/format-day';
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatNumber, formatUsd, joinNames } from '@/lib/utils';
import { useActivity, useListingActivity } from '../hooks';
import { activityParsers, toActivityFilter } from '../search-params';

const FIELDS = [
  'priceUsd',
  'addressLine',
  'city',
  'state',
  'postalCode',
  'latitude',
  'longitude',
  'beds',
  'baths',
  'sqft',
  'lotSqft',
  'yearBuilt',
  'stories',
  'garageSpaces',
  'renovatedYear',
  'roofYear',
  'hoaMonthlyUsd',
  'propertyTaxYearlyUsd',
  'description',
] as const;
const MONEY = ['priceUsd', 'hoaMonthlyUsd', 'propertyTaxYearlyUsd'];
const AREA = ['sqft', 'lotSqft'];

/** Tên trường và giá trị cho người đọc. Trường lạ thì hiện nguyên tên đã ghi. */
function useChangeText() {
  const { t } = useTranslation();
  const locale = useLocale();
  const labelOf = (field: string) => {
    if (field === 'name') return t('settings.name');
    if (field === 'status') return t('manage.status');
    if (field === 'type') return t('filters.type');
    if (field === 'licenseNumber') return t('users.license');
    if (field === 'licenseState') return t('brokerage.licenseState');
    if (field === 'role') return t('users.role');
    if (field === 'brokerage') return t('users.brokerage');
    if (field === 'agent') return t('assign.label');
    if (field === 'home') return t('activity.linkedHome');
    if (field === 'autoAssign') return t('brokerage.autoAssign');
    if (field === 'awayFrom') return t('away.firstDay');
    if (field === 'awayUntil') return t('away.lastDay');
    if (field === 'awayCover') return t('away.cover');
    if (field === 'features') return t('manage.sections.features');
    if (field === 'rooms') return t('manage.sections.rooms');
    const known = FIELDS.find((name) => name === field);
    return known ? t(`manage.fields.${known}`) : field;
  };
  /** API ghi mỗi phòng là `loại:tầng:rộng x dài`. */
  const roomOf = (room: string) => {
    const [kind, level, size] = room.split(':');
    const known = roomKindSchema.safeParse(kind).data;
    const [width, length] = (size ?? '').split('x');
    return known && level && width && length
      ? `${t(`rooms.kinds.${known}`)} (${level === '0' ? t('rooms.basement') : t('rooms.level', { number: level })}, ${t('rooms.size', { width, length })})`
      : room;
  };
  const valueOf = (field: string, value: ActivityChange['from']) => {
    if (value === null || value === '') {
      return t(field === 'agent' || field === 'awayCover' ? 'assign.nobody' : 'activity.empty');
    }
    if (typeof value === 'number') {
      if (MONEY.includes(field)) return formatUsd(value);
      return AREA.includes(field) ? formatNumber(value) : String(value);
    }
    const status = field === 'status' && LISTING_STATUSES.find((item) => item === value);
    if (status) return t(`listing.status.${status}`);
    const type = field === 'type' && PROPERTY_TYPES.find((item) => item === value);
    if (type) return t(`filters.types.${type}`);
    if (field === 'features') {
      const names = knownFeatures(value.split(',')).map((name) => t(`features.names.${name}`));
      return joinNames(names, locale);
    }
    if (field === 'rooms') return value.split(',').map(roomOf).join('; ');
    if (field === 'autoAssign') return t(value === 'on' ? 'users.on' : 'users.off');
    if (field === 'awayFrom' || field === 'awayUntil') return formatDay(value, locale);
    const role = field === 'role' && roleSchema.safeParse(value).data;
    return role ? t(`staff.roles.${role}`) : value;
  };
  return { labelOf, valueOf };
}

function Changes({ changes }: { changes: ActivityChange[] }) {
  const { t } = useTranslation();
  const { labelOf, valueOf } = useChangeText();
  return (
    <ul className="flex flex-col gap-1">
      {changes.map(({ field, from, to }) => (
        <li key={field} className="text-small break-words">
          {field === 'description' ? (
            <details className="fold">
              <summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">
                {t('activity.showDescription')}
              </summary>
              <dl className="grid gap-4 rounded-md bg-surface-muted p-4 text-small sm:grid-cols-2">
                {[
                  { label: t('activity.before'), value: from },
                  { label: t('activity.after'), value: to },
                ].map(({ label, value }) => (
                  <div key={label} className="min-w-0">
                    <dt className="font-medium">{label}</dt>
                    <dd className="mt-1 whitespace-pre-line">{valueOf(field, value)}</dd>
                  </div>
                ))}
              </dl>
            </details>
          ) : (
            <>
              <span className="me-1 text-text-muted">{labelOf(field)}</span>{' '}
              {t('activity.change', { from: valueOf(field, from), to: valueOf(field, to) })}
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

const keyOf = (action: Activity['action']) => action.replaceAll(/[.-]/g, '_');

const ICONS: Record<ActivityType, LucideIcon> = {
  homes: House,
  people: Users,
  clients: MessageSquare,
  accounts: UserCog,
  views: Eye,
};

/** Biểu tượng theo nhóm, để lướt nhanh thấy việc nào thuộc về nhà, khách hay nhân viên. */
function ActionIcon({ action }: Pick<Activity, 'action'>) {
  const type = ACTIVITY_TYPES.find((group) =>
    ACTIVITY_ACTIONS[group].some((known) => known === action),
  );
  const Icon = ICONS[type ?? 'accounts'];
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-full',
        IMPORTANT_ACTIONS.includes(action)
          ? 'bg-warning-soft text-warning'
          : 'bg-surface-muted text-text-muted',
      )}
    >
      <Icon className="size-5" />
    </span>
  );
}

/** Việc làm lặp lại liền nhau, như thêm mười tấm ảnh, gom thành một dòng. Việc có giá trị cũ và mới thì giữ riêng. */
export function groupRepeats(items: Activity[]): Activity[][] {
  const groups: Activity[][] = [];
  for (const item of items) {
    const group = groups.at(-1);
    const last = group?.[0];
    const isRepeat =
      last?.action === item.action &&
      last.actorName === item.actorName &&
      last.subject?.id === item.subject?.id &&
      last.changes.length + item.changes.length + last.edited.length + item.edited.length === 0 &&
      last.status === item.status;
    if (group && isRepeat) group.push(item);
    else groups.push([item]);
  }
  return groups;
}

const LINK =
  'relative underline underline-offset-4 before:absolute before:inset-x-0 before:-inset-y-2.5';

/** Nhà, người hay khách bị tác động; còn mở được thì là link. */
function Subject({ id, kind, label, isDeleted }: NonNullable<Activity['subject']>) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  if (kind === 'client') {
    return (
      <AppLink href={toPath(routes.client(id))} className={LINK}>
        {t('activity.clientOf', { address: label })}
      </AppLink>
    );
  }
  if (kind === 'seller') {
    return (
      <AppLink href={toPath(routes.inboxSeller(id))} className={LINK}>
        {t('activity.openSeller')}
      </AppLink>
    );
  }
  if (kind === 'person' || isDeleted) return label;
  return (
    <AppLink href={toPath(routes.editHome(id))} className={LINK}>
      {label}
    </AppLink>
  );
}

/** Phần đã sửa của một khách. Chỉ nói sửa mục nào, không có nội dung. */
function ClientEdits({ status, edited }: Pick<Activity, 'status' | 'edited'>) {
  const { t } = useTranslation();
  const locale = useLocale();
  const known = leadStatusSchema.safeParse(status).data;
  const parts = [
    known && t('activity.newStatus', { status: t(`inbox.status.${known}`) }),
    edited.includes('note') && t('activity.noteEdited'),
    edited.includes('remindOn') && t('activity.reminderEdited'),
    edited.includes('outcome') && t('activity.outcomeEdited'),
  ].filter((part) => typeof part === 'string');
  if (parts.length === 0) return null;
  return <p className="text-small text-text-muted">{joinNames(parts, locale)}</p>;
}

interface RowProps extends Omit<Activity, 'id'> {
  showsSubject: boolean;
  /** Ngày đã ghi ở đầu nhóm thì dòng chỉ còn giờ. */
  timeOnly?: boolean;
}

function Row({
  action,
  at,
  actorName,
  subject,
  changes,
  edited,
  status,
  count,
  times,
  showsSubject,
  timeOnly,
}: RowProps) {
  const { t } = useTranslation();
  return (
    <MessageItem className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-1 py-4 md:grid-cols-[auto_minmax(0,1fr)_11rem]">
      <ActionIcon action={action} />
      <div className="flex min-h-10 min-w-0 flex-col justify-center gap-1 break-words">
        <p>
          <span className="font-semibold">{t(`activity.actions.${keyOf(action)}`)}</span>
          {times > 1 ? (
            <span className="ms-2 inline-block rounded-full bg-surface-muted px-2 text-small text-text-muted">
              {t('activity.times', { count: times })}
            </span>
          ) : null}
        </p>
        {showsSubject && subject ? (
          <p className="text-small">
            <Subject {...subject} />
          </p>
        ) : null}
        {changes.length > 0 ? <Changes changes={changes} /> : null}
        <ClientEdits status={status} edited={edited} />
        {action === 'lead.export' && count !== null ? (
          <p className="text-small text-text-muted">{t('activity.exported', { count })}</p>
        ) : null}
      </div>
      <p className="flex flex-wrap gap-x-2 text-small max-md:col-start-2 md:min-h-10 md:flex-col md:justify-center md:text-end">
        <span className="min-w-0 font-medium break-words">{actorName ?? t('activity.system')}</span>
        <LocalTime value={at} timeOnly={timeOnly} className="text-text-muted" />
      </p>
    </MessageItem>
  );
}

const rowOf = (group: Activity[]) => ({
  ...group[0]!,
  times: group.reduce((sum, { times }) => sum + times, 0),
});

const subscribe = () => () => {};
/** Hôm nay ở máy người xem. Server không biết nên trả chuỗi rỗng, và chia ngày theo UTC. */
const useToday = () =>
  useSyncExternalStore(
    subscribe,
    () => dayOfDate(new Date()),
    () => '',
  );

/** Một ngày một khung, để thấy ngay việc nào hôm nay, việc nào hôm qua. */
function Days({ items }: { items: Activity[] }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const today = useToday();
  const days = new Map<string, Activity[]>();
  for (const item of items) {
    const day = today ? dayOfDate(new Date(item.at)) : item.at.slice(0, 10);
    days.set(day, [...(days.get(day) ?? []), item]);
  }
  return [...days].map(([day, list]) => (
    <section key={day} className="flex flex-col gap-2">
      <h3 className="flex flex-wrap gap-x-2 text-small font-semibold">
        {day === today ? <span>{t('priceHistory.today')}</span> : null}
        <span className={cn(day === today && 'font-normal text-text-muted')}>
          {formatFullDay(day, locale)}
        </span>
      </h3>
      <ul className={FRAME}>
        {groupRepeats(list).map((group) => {
          const { id, ...row } = rowOf(group);
          return <Row key={id} {...row} showsSubject timeOnly />;
        })}
      </ul>
    </section>
  ));
}

function ActivityPages({
  query,
  onPage,
  empty,
}: {
  query: ReturnType<typeof useActivity>;
  onPage: (page: number) => void;
  empty: ReactNode;
}) {
  const { t } = useTranslation();
  if (query.isPending) return <MessageListSkeleton label={t('activity.loading')} />;
  if (query.isError) {
    return <AccountError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const { data, meta } = query.data;
  if (data.length === 0) return empty;
  return (
    <>
      <div
        aria-busy={query.isPlaceholderData}
        className={cn(
          'flex flex-col gap-6 transition-opacity',
          query.isPlaceholderData && 'opacity-60',
        )}
      >
        <Days items={data} />
      </div>
      <Pagination meta={meta} onPage={onPage} />
    </>
  );
}

interface Choice {
  value: string;
  label: string;
}

/** Trang Activity. Quản lý lọc theo người trong công ty, ADMIN lọc theo công ty. */
export function ActivityList({ people, companies }: { people: Choice[]; companies: Choice[] }) {
  const { t } = useTranslation();
  const [state, setState] = useQueryStates(activityParsers);
  const { type, days, person, company } = state;
  // Đổi điều kiện thì về trang đầu.
  const filter = (next: Partial<typeof state>) => void setState({ ...next, page: null });
  const isFiltered = Boolean(type || days || person || company);
  return (
    <div className="flex flex-col gap-4">
      {/* Màn hẹp: nút lọc đứng cuối hàng, các nhóm vuốt ngang trong phần còn lại. */}
      <div className="flex items-center gap-2 lg:flex-wrap">
        <ChipFilter
          label={t('activity.filter')}
          value={type}
          onChange={(value) => filter({ type: value })}
          options={[
            { value: null, label: t('activity.all') },
            ...ACTIVITY_FILTERS.map((value) => ({ value, label: t(`activity.types.${value}`) })),
          ]}
        />
        <div className="ms-auto shrink-0 lg:ms-0">
          <ListToolbar
            filters={[
              {
                label: t('activity.period'),
                value: days ? String(days) : '',
                onChange: (value) =>
                  filter({ days: ACTIVITY_DAYS.find((item) => String(item) === value) ?? null }),
                options: [
                  { value: '', label: t('activity.anyTime') },
                  ...ACTIVITY_DAYS.map((item) => ({
                    value: String(item),
                    label: t('activity.lastDays', { count: item }),
                  })),
                ],
              },
              ...(people.length > 0
                ? [
                    {
                      label: t('activity.person'),
                      value: person ?? '',
                      onChange: (value: string) => filter({ person: value || null }),
                      options: [{ value: '', label: t('users.all') }, ...people],
                    },
                  ]
                : []),
              ...(companies.length > 0
                ? [
                    {
                      label: t('users.brokerage'),
                      value: company ?? '',
                      onChange: (value: string) => filter({ company: value || null }),
                      options: [{ value: '', label: t('users.anyBrokerage') }, ...companies],
                    },
                  ]
                : []),
            ]}
          />
        </div>
      </div>
      {type === 'views' ? (
        <p className="text-small text-text-muted">{t('activity.viewsHint')}</p>
      ) : null}
      <ActivityPages
        query={useActivity(toActivityFilter(state))}
        onPage={(page) => void setState({ page }, { history: 'push', scroll: true })}
        empty={
          isFiltered ? (
            <EmptyState
              title={t('activity.noMatchTitle')}
              description={t('activity.noMatchHint')}
              action={
                <Button variant="secondary" onClick={() => void setState(null)}>
                  {t('filters.reset')}
                </Button>
              }
            />
          ) : (
            <EmptyState title={t('activity.emptyTitle')} description={t('activity.emptyHint')} />
          )
        }
      />
    </div>
  );
}

/** Lịch sử của một người, nằm trong trang của họ nên số trang không lên URL. */
export function PersonActivity({ id }: { id: string }) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  return (
    <div className="flex flex-col gap-4">
      <ActivityPages
        query={useActivity({ personId: id, page })}
        onPage={setPage}
        empty={
          <EmptyState title={t('activity.emptyTitle')} description={t('activity.emptyHint')} />
        }
      />
    </div>
  );
}

/** Lịch sử của một căn nhà. */
export function ListingActivity({ id }: { id: string }) {
  const { t } = useTranslation();
  return (
    <MessageList
      query={useListingActivity(id)}
      groupBy={groupRepeats}
      emptyTitle={t('activity.emptyTitle')}
      emptyHint={t('activity.emptyHint')}
      loadingLabel={t('activity.loading')}
      moreLabel={t('activity.loadMore')}
    >
      {({ id: key }, group) => {
        const { id: _, ...row } = rowOf(group);
        return <Row key={key} {...row} showsSubject={false} />;
      }}
    </MessageList>
  );
}
