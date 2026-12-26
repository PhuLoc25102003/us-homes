'use client';

import {
  DEFAULT_LOAN,
  hasVisit,
  MAX_RATING,
  problemsOf,
  type ListingDetail,
  type SavedHome,
} from '@homes/shared';
import { Check, X } from 'lucide-react';
import Image from 'next/image';
import { useQueryState } from 'nuqs';
import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { FRAME } from '@/components/common/frame';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatNumber, formatUsd } from '@/lib/utils';
import {
  bestIndexes,
  compareParser,
  comparablePriorities,
  compareFeatures,
  isDifferent,
  MIN_COMPARED,
  monthlyPayment,
  pickMatch,
  priorityParser,
} from '../compare';
import { useHomesById, useSavedHomes } from '../hooks';
import { CompareVerdict } from './compare-verdict';
import { ListingStatus } from './listing-status';

const CELL = 'border-b border-border p-3 text-start align-top';
/** Ô số liệu ở màn hẹp chừa chỗ cho tên dòng nằm phía trên. */
const VALUE_CELL = cn(CELL, 'max-sm:pt-9');
/**
 * Tên dòng đứng yên khi cuộn ngang. Màn hẹp thì cột này gần như không có bề rộng và tên nằm trên các
 * số, để hai căn nhà vừa một màn hình.
 */
const NAME_CELL = cn(
  CELL,
  'sticky start-0 z-1 text-small font-normal text-text-muted max-sm:w-px max-sm:p-0 sm:w-44 sm:min-w-44 sm:bg-surface sm:ps-5',
);
const NAME = 'max-sm:absolute max-sm:top-2.5 max-sm:start-3 max-sm:whitespace-nowrap';

interface Row {
  name: string;
  values: (string | null)[];
  /** Vị trí các căn tốt nhất ở dòng này. */
  best: number[];
  /** Chênh bao nhiêu so với căn rẻ nhất. */
  extra?: (string | null)[];
}

/** Từng dòng số liệu. `null` là nhà không ghi mục đó. */
function useRows(homes: ListingDetail[]): Row[] {
  const { t } = useTranslation();
  const measured = (
    name: string,
    better: 'low' | 'high',
    of: (home: ListingDetail) => number | null,
    format: (value: number) => string,
  ): Row => {
    const values = homes.map(of);
    return {
      name,
      values: values.map((value) => (value === null ? null : format(value))),
      best: bestIndexes(values, better),
    };
  };
  const money = (name: string, of: (home: ListingDetail) => number, format = formatUsd): Row => {
    const lowest = Math.min(...homes.map(of));
    return {
      ...measured(name, 'low', of, format),
      extra: homes.map((home) => (of(home) > lowest ? `+${formatUsd(of(home) - lowest)}` : null)),
    };
  };
  const monthly = (value: number) => t('facts.monthly', { price: formatUsd(value) });
  const area = (value: number) => t('listing.sqft', { value: formatNumber(value) });
  return [
    money(t('compare.price'), ({ priceUsd }) => priceUsd),
    money(t('compare.payment'), (home) => Math.round(monthlyPayment(home)), monthly),
    measured(
      t('facts.pricePerSqft'),
      'low',
      ({ priceUsd, sqft }) => (sqft ? Math.round(priceUsd / sqft) : null),
      formatUsd,
    ),
    measured(t('compare.area'), 'high', ({ sqft }) => sqft, area),
    measured(t('compare.beds'), 'high', ({ beds }) => beds, String),
    measured(t('compare.baths'), 'high', ({ baths }) => baths, String),
    measured(t('facts.yearBuilt'), 'high', ({ yearBuilt }) => yearBuilt, String),
    measured(t('facts.renovated'), 'high', ({ renovatedYear }) => renovatedYear, String),
    measured(t('facts.roofYear'), 'high', ({ roofYear }) => roofYear, String),
    measured(t('facts.garage'), 'high', ({ garageSpaces }) => garageSpaces, String),
    // Một hay hai tầng là tuỳ người, không có bên nào tốt hơn.
    {
      name: t('facts.stories'),
      values: homes.map(({ stories }) => (stories === null ? null : String(stories))),
      best: [],
    },
    measured(t('facts.lot'), 'high', ({ lotSqft }) => lotSqft, area),
    measured(t('facts.hoa'), 'low', ({ hoaMonthlyUsd }) => hoaMonthlyUsd, monthly),
    {
      name: t('facts.type'),
      values: homes.map(({ type }) => t(`filters.types.${type}`)),
      best: [],
    },
  ];
}

/** Phần khách tự ghi. Không căn nào có thì bỏ cả dòng. */
function usePersonalRows(homes: (SavedHome | undefined)[]) {
  const { t } = useTranslation();
  const rows = [
    {
      name: t('visit.rating'),
      values: homes.map((home) =>
        home?.rating ? t('visit.score', { rating: home.rating, max: MAX_RATING }) : '',
      ),
    },
    {
      name: t('visit.found'),
      values: homes.map((home) => {
        if (!home || !hasVisit(home)) return '';
        const problems = problemsOf(home.checks);
        if (problems.length === 0) return t('visit.problems', { count: 0 });
        return problems.map((item) => t(`visit.items.${item}`)).join('\n');
      }),
    },
    { name: t('note.label'), values: homes.map((home) => home?.note ?? '') },
  ];
  return rows.filter(({ values }) => values.some(Boolean));
}

export function CompareHomes() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const [ids, setIds] = useQueryState('homes', compareParser);
  const [priorities, setPriorities] = useQueryState('by', priorityParser);
  const saved = useSavedHomes();
  const compared = useHomesById(ids);

  if (saved.isError) {
    return <AccountError error={saved.error} onRetry={() => void saved.refetch()} />;
  }
  if (saved.isPending || compared.isPending) {
    return (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-40" />
        <Skeleton className="h-72" />
      </LoadingState>
    );
  }
  if (compared.isError) {
    return (
      <ErrorState
        title={t('errors.title')}
        description={t('errors.hint')}
        onRetry={compared.refetch}
      />
    );
  }
  const gone = compared.goneCount > 0 ? t('compare.gone', { count: compared.goneCount }) : null;
  if (compared.homes.length < MIN_COMPARED) {
    return (
      <EmptyState
        title={t('compare.emptyTitle')}
        description={gone ?? t('compare.emptyHint')}
        action={
          <Button asChild>
            <AppLink href={toPath(routes.savedHomes)}>{t('compare.choose')}</AppLink>
          </Button>
        }
      />
    );
  }
  const verdict = pickMatch(compared.homes, priorities);
  const mine = new Map(saved.data.map((home) => [home.id, home]));
  return (
    <div className="flex flex-col gap-6">
      {gone ? <p role="status">{gone}</p> : null}
      <CompareVerdict
        verdict={verdict}
        comparable={comparablePriorities(compared.homes)}
        priorities={priorities}
        onChange={setPriorities}
      />
      <CompareTable
        homes={compared.homes}
        mine={mine}
        matchId={verdict.kind === 'match' ? verdict.home.id : null}
        onRemove={(id) => void setIds(ids.filter((other) => other !== id))}
      />
      <p className="max-w-[65ch] text-small text-text-muted">
        {t('compare.loan', {
          down: DEFAULT_LOAN.downPaymentPct,
          rate: DEFAULT_LOAN.rateApr,
          years: DEFAULT_LOAN.termYears,
        })}{' '}
        {t('cost.disclaimer')}
      </p>
    </div>
  );
}

function CompareTable({
  homes,
  mine,
  matchId,
  onRemove,
}: {
  homes: ListingDetail[];
  /** Nhà đã lưu theo id: ghi chú và sổ đi xem. */
  mine: Map<string, SavedHome>;
  /** Căn hợp nhất, để tô cả cột. */
  matchId: string | null;
  onRemove: (id: string) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const scroller = useRef<HTMLDivElement>(null);
  const rows = useRows(homes);
  const different = rows.filter(({ values }) => isDifferent(values));
  // Giống nhau ở mọi căn thì không chiếm một dòng của bảng. Không căn nào ghi thì bỏ hẳn.
  const same = rows.flatMap(({ name, values: [value] }, index) =>
    value && !different.includes(rows[index]!) ? [`${name}: ${value}`] : [],
  );
  const { shared, some } = compareFeatures(homes);
  same.push(...shared.map((feature) => t(`features.names.${feature}`)));
  const tint = (home: ListingDetail) => home.id === matchId && 'bg-primary-soft';
  const personal = usePersonalRows(homes.map(({ id }) => mine.get(id)));
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-1.5 text-text-muted">
        <Check aria-hidden className="size-4 text-primary" />
        {t('compare.bestHint')}
      </p>
      {/* Vùng cuộn nhận focus được để cuộn bằng bàn phím. */}
      <div
        ref={scroller}
        role="region"
        aria-labelledby={id}
        tabIndex={0}
        className={cn(
          FRAME,
          'relative overflow-x-auto [&_tbody:last-child>tr:last-child>*]:border-b-0',
        )}
      >
        <table className="w-full border-separate border-spacing-0">
          <caption id={id} className="sr-only">
            {t('compare.caption', { count: homes.length })}
          </caption>
          <thead>
            <tr>
              <td className={NAME_CELL} />
              {homes.map((home) => (
                <th
                  key={home.id}
                  scope="col"
                  className={cn(
                    CELL,
                    // Hẹp hơn nửa màn hình một chút, để lộ mép căn thứ ba là biết còn cuộn được.
                    'w-1/2 min-w-38 rounded-t-lg font-normal sm:min-w-44',
                    homes.length === 3 && 'w-1/3',
                    homes.length === 4 && 'w-1/4',
                    tint(home),
                  )}
                >
                  <HomeHeader
                    home={home}
                    isMatch={home.id === matchId}
                    onRemove={
                      homes.length > MIN_COMPARED
                        ? () => {
                            onRemove(home.id);
                            scroller.current?.focus();
                          }
                        : null
                    }
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {different.map(({ name, values, best, extra }) => (
              <tr key={name}>
                <th scope="row" className={NAME_CELL}>
                  <span className={NAME}>{name}</span>
                </th>
                {homes.map((home, index) => (
                  <td key={home.id} className={cn(VALUE_CELL, tint(home))}>
                    <Value value={values[index] ?? null} isBest={best.includes(index)} />
                    {extra?.[index] ? (
                      <span className="block text-small text-text-muted">{extra[index]}</span>
                    ) : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {some.length > 0 ? (
            <tbody>
              <tr>
                {/* Chữ dính ở mép khi cuộn ngang; ô thì rộng cả bảng. */}
                <th
                  scope="rowgroup"
                  colSpan={homes.length + 1}
                  className={cn(CELL, 'bg-surface-muted font-semibold sm:ps-5')}
                >
                  <span className="sticky start-3 sm:start-5">{t('compare.features')}</span>
                </th>
              </tr>
              {some.map((feature) => (
                <tr key={feature}>
                  <th scope="row" className={NAME_CELL}>
                    <span className={NAME}>{t(`features.names.${feature}`)}</span>
                  </th>
                  {homes.map((home) => (
                    <td key={home.id} className={cn(VALUE_CELL, tint(home))}>
                      {home.features.includes(feature) ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                          <Check aria-hidden className="size-4 shrink-0" />
                          {t('compare.has')}
                        </span>
                      ) : (
                        <span className="text-text-muted">{t('compare.unknown')}</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ) : null}
          <tbody className="empty:hidden">
            {personal.map(({ name, values }) => (
              <tr key={name}>
                <th scope="row" className={NAME_CELL}>
                  <span className={NAME}>{name}</span>
                </th>
                {homes.map((home, index) => (
                  <td
                    key={home.id}
                    className={cn(
                      VALUE_CELL,
                      'max-w-72 wrap-anywhere whitespace-pre-line',
                      tint(home),
                    )}
                  >
                    {values[index]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {same.length > 0 ? (
        <p>
          <span className="font-semibold">{t('compare.same')}</span> {same.join(', ')}
        </p>
      ) : null}
    </div>
  );
}

function Value({ value, isBest }: { value: string | null; isBest: boolean }) {
  const { t } = useTranslation();
  if (value === null) return <span className="text-text-muted">{t('compare.unknown')}</span>;
  if (!isBest) return value;
  return (
    <span className="inline-flex items-start gap-1.5 font-semibold text-primary">
      <Check aria-hidden className="mt-1 size-4 shrink-0" />
      <span>
        {value} <span className="sr-only">({t('compare.best')})</span>
      </span>
    </span>
  );
}

function HomeHeader({
  home,
  isMatch,
  onRemove,
}: {
  home: ListingDetail;
  isMatch: boolean;
  onRemove: (() => void) | null;
}) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  return (
    <div className="flex flex-col gap-2">
      <div className="relative aspect-[3/2] overflow-hidden rounded-md bg-surface-muted">
        {home.coverPhotoUrl ? (
          <Image src={home.coverPhotoUrl} alt="" fill sizes="320px" className="object-cover" />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-small text-text-muted">
            {t('listing.noPhoto')}
          </span>
        )}
        <ListingStatus status={home.status} className="absolute top-2 start-2" />
        {onRemove ? (
          <Button
            variant="secondary"
            size="icon"
            aria-label={t('compare.remove', { address: home.addressLine })}
            className="absolute top-1 end-1 rounded-full"
            onClick={onRemove}
          >
            <X aria-hidden className="size-5" />
          </Button>
        ) : null}
      </div>
      <AppLink
        href={toPath(routes.listing(home))}
        className="inline-flex min-h-11 flex-col font-semibold underline-offset-4 hover:underline"
      >
        {home.addressLine}
        <span className="text-small font-normal text-text-muted">
          {home.city}, {home.state}
        </span>
      </AppLink>
      {isMatch ? <p className="font-semibold text-primary">{t('compare.match')}</p> : null}
    </div>
  );
}
