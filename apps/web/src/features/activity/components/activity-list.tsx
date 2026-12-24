'use client';

import {
  ACTIVITY_ACTIONS,
  ACTIVITY_TYPES,
  LISTING_STATUSES,
  PROPERTY_TYPES,
  roleSchema,
  type Activity,
  type ActivityChange,
  type ActivityType,
} from '@homes/shared';
import { Eye, House, MessageSquare, UserCog, Users, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { LocalTime } from '@/components/common/local-time';
import { MessageItem, MessageList } from '@/components/common/message-list';
import { formatDay } from '@/lib/format-day';
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { formatNumber, formatUsd } from '@/lib/utils';
import { useActivity, useListingActivity } from '../hooks';
import type { ActivityFilter } from '../queries';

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
    const known = FIELDS.find((name) => name === field);
    return known ? t(`manage.fields.${known}`) : field;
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
            <details>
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
              <span className="text-text-muted">{labelOf(field)}</span>{' '}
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
      className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-muted text-text-muted"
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
      last.changes.length + item.changes.length === 0;
    if (group && isRepeat) group.push(item);
    else groups.push([item]);
  }
  return groups;
}

function Row({ action, at, actorName, subject, changes, showsSubject, count }: RowProps) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const canOpen = subject?.kind === 'home' && !subject.isDeleted;
  return (
    <MessageItem className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 py-4">
      <ActionIcon action={action} />
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <p className="min-w-0 break-words">
          <span className="font-medium">{t(`activity.actions.${keyOf(action)}`)}</span>
          {showsSubject && subject?.kind === 'client' ? (
            <>
              {': '}
              <AppLink
                href={toPath(routes.client(subject.id))}
                className="relative underline underline-offset-4 before:absolute before:inset-x-0 before:-inset-y-2.5"
              >
                {t('activity.openClient')}
              </AppLink>
            </>
          ) : showsSubject && subject ? (
            <>
              {': '}
              {canOpen ? (
                <AppLink
                  href={toPath(routes.editHome(subject.id))}
                  className="relative underline underline-offset-4 before:absolute before:inset-x-0 before:-inset-y-2.5"
                >
                  {subject.label}
                </AppLink>
              ) : (
                subject.label
              )}
            </>
          ) : null}
          {count > 1 ? (
            <span className="ms-2 inline-block rounded-full bg-surface-muted px-2 text-small text-text-muted">
              {t('activity.times', { count })}
            </span>
          ) : null}
        </p>
        <p className="text-small text-text-muted">
          {actorName ?? t('activity.system')}, <LocalTime value={at} />
        </p>
      </div>
      {changes.length > 0 ? (
        <div className="col-start-2">
          <Changes changes={changes} />
        </div>
      ) : null}
    </MessageItem>
  );
}

interface RowProps extends Omit<Activity, 'id'> {
  showsSubject: boolean;
  /** Làm bao nhiêu lần liền nhau; `at` là lần mới nhất. */
  count: number;
}

function List({
  query,
  showsSubject,
}: {
  query: ReturnType<typeof useActivity>;
  showsSubject: boolean;
}) {
  const { t } = useTranslation();
  return (
    <MessageList
      query={query}
      groupBy={groupRepeats}
      emptyTitle={t('activity.emptyTitle')}
      emptyHint={t('activity.emptyHint')}
      loadingLabel={t('activity.loading')}
      moreLabel={t('activity.loadMore')}
    >
      {({ id, ...item }, group) => (
        <Row key={id} {...item} count={group.length} showsSubject={showsSubject} />
      )}
    </MessageList>
  );
}

/** Lịch sử của công ty, hoặc của một người khi có `personId`. */
export function ActivityList(filter: ActivityFilter) {
  return <List query={useActivity(filter)} showsSubject />;
}

/** Lịch sử của một căn nhà. */
export function ListingActivity({ id }: { id: string }) {
  return <List query={useListingActivity(id)} showsSubject={false} />;
}
