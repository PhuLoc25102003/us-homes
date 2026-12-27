'use client';

import { NEARBY_RADII_MILES, type ListingArea, type NearbyHome } from '@homes/shared';
import { ArrowRight, MapPin } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { ScrollRow } from '@/components/common/scroll-row';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useNearbyHomes } from '../hooks';
import type { NearbyArea } from '../local-homes';
import type { NearbyReason } from '../nearby';
import { formatPlace, NOWHERE } from '../place';
import { serializeSearch } from '../search-params';
import { AreaPicker } from './area-picker';
import { ListingCard } from './listing-card';

/** Đủ cho hàng thẻ nhà cao nhất. Trạng thái nào cũng cao bằng nhau nên không đẩy phần bên dưới. */
const HEIGHT = 'min-h-[43rem] sm:min-h-[40.5rem] lg:min-h-[39.5rem]';
const CARD = 'w-[min(20rem,80vw)] shrink-0';
const [NEAR_MILES] = NEARBY_RADII_MILES;

const REASONS = {
  priceAndBeds: 'nearby.reasons.priceAndBeds',
  price: 'nearby.reasons.price',
  beds: 'nearby.reasons.beds',
  type: 'nearby.reasons.type',
  close: 'nearby.reasons.close',
} as const satisfies Record<NearbyReason, string>;

/** Vì sao tìm ở nơi này. */
const AROUND = {
  chosen: 'nearby.aroundPlace',
  usual: 'nearby.aroundUsual',
  zone: 'nearby.aroundZone',
  busy: 'nearby.aroundBusy',
} as const;

/** Tên nơi khách chọn. `null` khi đó là vị trí của máy. */
const nameOf = (area: NearbyArea) =>
  'latitude' in area ? null : formatPlace({ ...NOWHERE, ...area });

/** Tên ngắn cho dòng khoảng cách trên thẻ. */
const cityOf = (area: NearbyArea) => ('latitude' in area ? null : (area.city ?? area.zip ?? null));

/**
 * Nhà gợi ý cho riêng từng người, có sẵn ngay khi mở trang và không bắt khách chọn gì. Muốn chỉnh thì có
 * nút đổi khu vực. Trang chủ là trang tĩnh nên phần này tải ở trình duyệt.
 */
export function NearbyHomes({
  areas,
  below,
}: {
  areas: ListingArea[];
  /** Nhà ở phần ngay bên dưới, để hai phần không lặp nhau. */
  below: string[];
}) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const { area, source, isPending, isError, refetch, meta, homes, closest, forget } =
    useNearbyHomes(areas, below);
  const title = useRef<HTMLHeadingElement>(null);
  const place = area && nameOf(area);
  const isStart = source === 'zone' || source === 'busy';
  const isEmpty = !isPending && !isError && homes.length === 0;
  // Ô chọn biến mất khi có nơi mới, nên đưa bàn phím về đầu mục.
  const focusTitle = () => title.current?.focus();
  const forgetAll = () => {
    forget?.();
    focusTitle();
  };

  // Web chưa có nhà nào đang bán.
  if (!area && !isPending) return null;
  return (
    <section
      aria-labelledby="nearby-title"
      className={cn('-mb-4 flex flex-col gap-y-6 lg:-mb-6 lg:gap-y-8', HEIGHT)}
    >
      <div className="gutter flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="min-w-0">
          <h2
            id="nearby-title"
            ref={title}
            tabIndex={-1}
            className="font-display text-city font-light text-balance outline-none"
          >
            {t('nearby.title')}
          </h2>
          {/* Chừa sẵn chỗ cho câu dài, để có kết quả thì hàng thẻ không nhảy. */}
          <p className="mt-3 min-h-[4lh] max-w-[65ch] text-text-muted sm:min-h-[2lh]">
            {area ? <Summary place={place} source={source} meta={meta} closest={closest} /> : null}
          </p>
        </div>
        {/* Không có nhà thì bên dưới đã có sẵn ô chọn nơi khác. */}
        {!isEmpty ? (
          <ChangeArea onForget={forget ? forgetAll : undefined} />
        ) : forget ? (
          <Button variant="secondary" onClick={forgetAll}>
            {t('nearby.forget')}
          </Button>
        ) : null}
      </div>
      {isPending || !area || isError || isEmpty ? <div className="gutter">{body()}</div> : body()}
    </section>
  );

  function body(): ReactNode {
    if (isPending || !area) return <RowSkeleton label={t('search.loading')} />;
    if (isError) {
      return (
        <ErrorState title={t('errors.title')} description={t('errors.hint')} onRetry={refetch} />
      );
    }
    if (isEmpty) {
      const isLost = meta?.isPlaceFound === false;
      return (
        <EmptyState
          title={
            isLost
              ? t('nearby.unknownTitle', { place })
              : t('nearby.emptyTitle', { radius: meta?.radiusMiles })
          }
          description={t(isLost ? 'nearby.unknownHint' : 'nearby.emptyHint')}
          action={<AreaPicker onChosen={focusTitle} />}
        />
      );
    }
    return (
      <ScrollRow
        // Hàng thẻ chạy ra tới mép màn hình, căn đầu thẳng với tiêu đề.
        frameClassName="rounded-none"
        discClassName="top-26"
        className="scroll-px-(--gutter) rounded-none px-(--gutter)"
      >
        <ul className="flex gap-5">
          {homes.map(({ home, reason }) => (
            <li key={home.id} className={CARD}>
              <ListingCard
                listing={home}
                sizes="20rem"
                note={
                  <Why
                    home={home}
                    // Nơi này do web chọn, nên gần nó chưa phải là một lý do.
                    reason={isStart && reason === 'close' ? null : reason}
                    place={place && cityOf(area)}
                  />
                }
              />
            </li>
          ))}
          {closest ? (
            <li className={CARD}>
              <AppLink
                href={serializeSearch(toPath(routes.homes), {
                  city: closest.city,
                  state: closest.state,
                })}
                className="flex aspect-[4/3] items-center justify-center gap-2 rounded-xl bg-surface-muted p-6 text-center text-h3 font-semibold hover:bg-primary-soft"
              >
                {t('nearby.seeAll', { place: closest.city })}
                <ArrowRight aria-hidden className="size-5 shrink-0 rtl:rotate-180" />
              </AppLink>
            </li>
          ) : null}
        </ul>
      </ScrollRow>
    );
  }
}

/** Đang tìm quanh đâu, rộng bao nhiêu, và vì sao phải tìm rộng hơn. */
function Summary({
  place,
  source,
  meta,
  closest,
}: Pick<ReturnType<typeof useNearbyHomes>, 'source' | 'meta' | 'closest'> & {
  place: string | null;
}) {
  const { t } = useTranslation();
  const around = place ? t(AROUND[source], { place }) : t('nearby.aroundYou');
  if (!meta || !closest || source === 'zone' || source === 'busy') return around;
  const radius = meta.radiusMiles;
  const hasClose = closest.distanceMiles <= NEAR_MILES;
  const range =
    radius === NEAR_MILES
      ? t('nearby.within', { radius })
      : t(hasClose ? 'nearby.widerFew' : 'nearby.widerNone', { near: NEAR_MILES, radius });
  return `${around} ${range}`;
}

function Why({
  home,
  reason,
  place,
}: {
  home: NearbyHome;
  reason: NearbyReason | null;
  place: string | null;
}) {
  const { t } = useTranslation();
  // Vị trí đã làm tròn, nên không nói gần hơn một dặm.
  const count = Math.max(1, Math.round(home.distanceMiles));
  return (
    <p>
      <span className="flex items-center gap-1.5 font-medium text-primary">
        <MapPin aria-hidden className="size-4 shrink-0" />
        {place ? t('nearby.awayFrom', { count, place }) : t('nearby.away', { count })}
      </span>
      {reason ? (
        <span className="block text-small text-text-muted">{t(REASONS[reason])}</span>
      ) : null}
    </p>
  );
}

/** Phần phụ cho ai muốn chỉnh: gợi ý dựa vào đâu, đổi nơi, xoá những gì máy này nhớ. */
function ChangeArea({ onForget }: { onForget?: () => void }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="secondary">
          <MapPin aria-hidden className="size-4" />
          {t('nearby.change')}
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={t('nearby.change')} className="w-88">
        <p className="mb-4 text-small">{t('nearby.basis')}</p>
        <AreaPicker onChosen={() => setIsOpen(false)} />
        {onForget ? (
          <Button variant="ghost" className="mt-2 w-full" onClick={onForget}>
            {t('nearby.forget')}
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

function RowSkeleton({ label }: { label: string }) {
  return (
    <LoadingState label={label}>
      <ul aria-hidden className="flex gap-5 overflow-hidden py-1">
        {[1, 2, 3, 4].map((key) => (
          <li key={key} className={CARD}>
            <Skeleton className="aspect-[4/3] rounded-xl" />
            <div className="flex flex-col gap-2 px-1 pt-6">
              <Skeleton className="h-5 w-3/5" />
              <Skeleton className="h-6 w-4/5" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </li>
        ))}
      </ul>
    </LoadingState>
  );
}
