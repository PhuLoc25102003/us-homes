'use client';

import { DEFAULT_LOAN, type ListingDetail } from '@homes/shared';
import { X } from 'lucide-react';
import Image from 'next/image';
import { useQueryState } from 'nuqs';
import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatNumber, formatUsd } from '@/lib/utils';
import { compareParser, isDifferent, MIN_COMPARED, monthlyPayment } from '../compare';
import { useComparedHomes, useSavedHomes } from '../hooks';
import { ListingStatus } from './listing-status';

const CELL = 'border-b border-border p-3 text-left align-top';
/** Cột tên đứng yên khi cuộn ngang, nên phải có nền đặc. */
const NAME_CELL = cn(CELL, 'sticky left-0 z-1 w-28 min-w-28 bg-bg pl-0 sm:w-44 sm:min-w-44');

/** Từng dòng số liệu. `null` là nhà không ghi mục đó. */
function useRows(homes: ListingDetail[]) {
  const { t } = useTranslation();
  const row = (name: string, value: (home: ListingDetail) => string | null) => ({
    name,
    values: homes.map(value),
  });
  return [
    row(t('compare.price'), ({ priceUsd }) => formatUsd(priceUsd)),
    row(t('compare.payment'), (home) =>
      t('facts.monthly', { price: formatUsd(monthlyPayment(home)) }),
    ),
    row(t('facts.pricePerSqft'), ({ priceUsd, sqft }) =>
      sqft ? formatUsd(priceUsd / sqft) : null,
    ),
    row(t('compare.beds'), ({ beds }) => String(beds)),
    row(t('compare.baths'), ({ baths }) => String(baths)),
    row(t('compare.area'), ({ sqft }) =>
      sqft ? t('listing.sqft', { value: formatNumber(sqft) }) : null,
    ),
    row(t('facts.type'), ({ type }) => t(`filters.types.${type}`)),
    row(t('facts.yearBuilt'), ({ yearBuilt }) => (yearBuilt ? String(yearBuilt) : null)),
    row(t('facts.hoa'), ({ hoaMonthlyUsd }) =>
      hoaMonthlyUsd === null ? null : t('facts.monthly', { price: formatUsd(hoaMonthlyUsd) }),
    ),
  ];
}

export function CompareHomes() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const [ids, setIds] = useQueryState('homes', compareParser);
  const saved = useSavedHomes();
  const compared = useComparedHomes(ids);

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
  const notes = new Map(saved.data.map(({ id, note }) => [id, note]));
  return (
    <div className="flex flex-col gap-4">
      {gone ? <p role="status">{gone}</p> : null}
      <p className="text-text-muted">{t('compare.boldHint')}</p>
      <CompareTable
        homes={compared.homes}
        notes={notes}
        onRemove={(id) => void setIds(ids.filter((other) => other !== id))}
      />
      <p className="max-w-[65ch] text-small text-text-muted">
        {t('compare.loan', {
          down: DEFAULT_LOAN.downPaymentPct,
          rate: DEFAULT_LOAN.rateApr,
          years: DEFAULT_LOAN.termYears,
        })}{' '}
        {t('mortgage.disclaimer')}
      </p>
    </div>
  );
}

function CompareTable({
  homes,
  notes,
  onRemove,
}: {
  homes: ListingDetail[];
  notes: Map<string, string>;
  onRemove: (id: string) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const scroller = useRef<HTMLDivElement>(null);
  const rows = useRows(homes);
  const hasNotes = homes.some((home) => notes.get(home.id));
  return (
    // Vùng cuộn nhận focus được để cuộn bằng bàn phím.
    <div
      ref={scroller}
      role="region"
      aria-labelledby={id}
      tabIndex={0}
      className="relative overflow-x-auto"
    >
      <table className="w-full border-separate border-spacing-0">
        <caption id={id} className="sr-only">
          {t('compare.caption', { count: homes.length })}
        </caption>
        <thead>
          <tr>
            <td className={NAME_CELL} />
            {homes.map((home) => (
              <th key={home.id} scope="col" className={cn(CELL, 'min-w-44 font-normal')}>
                <HomeHeader
                  home={home}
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
          {rows.map(({ name, values }) => {
            const differs = isDifferent(values);
            return (
              <tr key={name}>
                <th scope="row" className={cn(NAME_CELL, 'text-small font-normal text-text-muted')}>
                  {name}
                  {differs ? <span className="sr-only"> ({t('compare.differs')})</span> : null}
                </th>
                {values.map((value, index) => (
                  <td key={homes[index]?.id} className={cn(CELL, differs && 'font-semibold')}>
                    {value ?? (
                      <span className="font-normal text-text-muted">{t('compare.unknown')}</span>
                    )}
                  </td>
                ))}
              </tr>
            );
          })}
          {hasNotes ? (
            <tr>
              <th scope="row" className={cn(NAME_CELL, 'text-small font-normal text-text-muted')}>
                {t('note.label')}
              </th>
              {homes.map((home) => (
                <td key={home.id} className={cn(CELL, 'max-w-72 break-words whitespace-pre-line')}>
                  {notes.get(home.id)}
                </td>
              ))}
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

function HomeHeader({ home, onRemove }: { home: ListingDetail; onRemove: (() => void) | null }) {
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
        <ListingStatus status={home.status} className="absolute top-2 left-2" />
        {onRemove ? (
          <Button
            variant="secondary"
            size="icon"
            aria-label={t('compare.remove', { address: home.addressLine })}
            className="absolute top-1 right-1 rounded-full"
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
    </div>
  );
}
