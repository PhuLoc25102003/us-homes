'use client';

import {
  LISTING_STATUSES,
  PROPERTY_TYPES,
  roleSchema,
  type Activity,
  type ActivityChange,
} from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { LocalTime } from '@/components/common/local-time';
import { MessageItem, MessageList } from '@/components/common/message-list';
import { routes } from '@/lib/routes';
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
  const labelOf = (field: string) => {
    if (field === 'name') return t('settings.name');
    if (field === 'status') return t('manage.status');
    if (field === 'type') return t('filters.type');
    if (field === 'licenseNumber') return t('users.license');
    if (field === 'licenseState') return t('brokerage.licenseState');
    if (field === 'role') return t('users.role');
    if (field === 'brokerage') return t('users.brokerage');
    if (field === 'agent') return t('assign.label');
    const known = FIELDS.find((name) => name === field);
    return known ? t(`manage.fields.${known}`) : field;
  };
  const valueOf = (field: string, value: ActivityChange['from']) => {
    if (value === null || value === '') {
      return t(field === 'agent' ? 'assign.nobody' : 'activity.empty');
    }
    if (typeof value === 'number') {
      if (MONEY.includes(field)) return formatUsd(value);
      return AREA.includes(field) ? formatNumber(value) : String(value);
    }
    const status = field === 'status' && LISTING_STATUSES.find((item) => item === value);
    if (status) return t(`listing.status.${status}`);
    const type = field === 'type' && PROPERTY_TYPES.find((item) => item === value);
    if (type) return t(`filters.types.${type}`);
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
        <li key={field} className="break-words">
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

function Row({ action, at, actorName, subject, changes, showsSubject }: RowProps) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const canOpen = subject?.kind === 'home' && !subject.isDeleted;
  return (
    <MessageItem>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p className="min-w-0 break-words">
          <span className="font-medium">{t(`activity.actions.${keyOf(action)}`)}</span>
          {showsSubject && subject ? (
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
        </p>
        <p className="text-small text-text-muted">
          {actorName ?? t('activity.system')}, <LocalTime value={at} />
        </p>
      </div>
      {changes.length > 0 ? <Changes changes={changes} /> : null}
    </MessageItem>
  );
}

interface RowProps extends Omit<Activity, 'id'> {
  showsSubject: boolean;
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
      emptyTitle={t('activity.emptyTitle')}
      emptyHint={t('activity.emptyHint')}
      loadingLabel={t('activity.loading')}
      moreLabel={t('activity.loadMore')}
    >
      {({ id, ...item }) => <Row key={id} {...item} showsSubject={showsSubject} />}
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
