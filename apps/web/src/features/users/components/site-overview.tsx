'use client';

import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { FocusBand, OverviewColumns, OverviewSkeleton } from '@/components/common/focus-band';
import { ListPanel, PanelRow } from '@/components/common/list-panel';
import { WeeklyChart } from '@/components/common/weekly-chart';
import { routes } from '@/lib/routes';
import { formatNumber } from '@/lib/utils';
import { useLocalePath } from '@/lib/use-locale-path';
import { useSiteOverview } from '../hooks';

/** Tình trạng của cả trang, cho ADMIN: tài khoản, an toàn và quy mô từng công ty. Không có gì về khách. */
export function SiteOverviewPanel() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const overview = useSiteOverview();

  if (overview.isPending) return <OverviewSkeleton />;
  if (overview.isError) {
    return <AccountError error={overview.error} onRetry={() => void overview.refetch()} />;
  }
  const { homesForSale, lockedCount, staffCount, staffWithoutMfa, weeks, brokerages } =
    overview.data;
  const { count, people } = staffWithoutMfa;
  const thisWeek = weeks.at(-1);
  const lastWeek = weeks.at(-2);
  const maxHomes = Math.max(1, ...brokerages.top.map(({ homesForSale: homes }) => homes));
  const users = toPath(routes.users);
  const noMfaHref = `${users}?access=no-mfa`;
  const brokeragesHref = toPath(routes.brokerages);
  return (
    <div className="flex flex-col gap-6">
      <FocusBand
        headline={t('siteOverview.noMfa', { count })}
        hint={t(count === 0 ? 'siteOverview.noMfaNone' : 'siteOverview.noMfaHint')}
        action={count > 0 ? { href: noMfaHref, label: t('siteOverview.noMfaAction') } : null}
        progress={{
          done: staffCount - count,
          total: staffCount,
          label: t('siteOverview.ready', { ready: staffCount - count, count: staffCount }),
        }}
        chart={
          <WeeklyChart
            title={t('siteOverview.weekly')}
            series={[t('inbox.buyers'), t('account.staff')]}
            weeks={weeks.map(({ start, buyers, staff }) => ({ start, values: [buyers, staff] }))}
          />
        }
        facts={[
          {
            label: t('siteOverview.homes'),
            value: homesForSale,
            hint: t('siteOverview.homesHint'),
            href: `${toPath(routes.manageHomes)}?status=active`,
          },
          {
            label: t('siteOverview.accountsThisWeek'),
            value: thisWeek ? thisWeek.buyers + thisWeek.staff : 0,
            hint: t('overview.lastWeek', {
              value: formatNumber(lastWeek ? lastWeek.buyers + lastWeek.staff : 0),
            }),
          },
          {
            label: t('siteOverview.locked'),
            value: lockedCount,
            hint: t('siteOverview.lockedHint'),
            href: `${users}?access=locked`,
          },
          { label: t('brokerages.title'), value: brokerages.count, href: brokeragesHref },
        ]}
      />
      <OverviewColumns
        lists={
          <ListPanel
            title={t('siteOverview.noMfaTitle')}
            hint={t(count === 0 ? 'siteOverview.noMfaNone' : 'siteOverview.noMfaList')}
            more={
              count > people.length
                ? { href: noMfaHref, label: t('siteOverview.noMfaAll', { count }) }
                : null
            }
          >
            {people.map(({ id, name, brokerageName }) => (
              <PanelRow
                key={id}
                href={toPath(routes.user(id))}
                name={name}
                aside={brokerageName ?? t('users.none')}
              />
            ))}
          </ListPanel>
        }
        charts={
          <ListPanel
            title={t('brokerages.title')}
            hint={t('siteOverview.brokeragesHint')}
            more={
              brokerages.count > brokerages.top.length
                ? {
                    href: brokeragesHref,
                    label: t('siteOverview.allBrokerages', { count: brokerages.count }),
                  }
                : null
            }
          >
            {brokerages.top.map(({ id, name, staff, homesForSale: homes }) => (
              <PanelRow
                key={id}
                href={`${users}?company=${encodeURIComponent(id)}`}
                name={name}
                aside={`${t('brokerages.homes', { count: homes })} · ${t('brokerages.people', { count: staff })}`}
              >
                <div aria-hidden className="mt-2 h-2.5">
                  <div
                    className="h-full rounded-sm bg-chart-1"
                    style={{ width: `${(homes / maxHomes) * 100}%` }}
                  />
                </div>
              </PanelRow>
            ))}
          </ListPanel>
        }
      />
    </div>
  );
}
