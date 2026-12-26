import type { ListingDetail } from '@homes/shared';
import type { Translate } from '@/lib/i18n/server';
import { formatNumber } from '@/lib/utils';

/** Các con số chính của căn nhà, trên dải nền thương hiệu ngay dưới địa chỉ. Số nào thiếu thì bỏ. Cột đủ rộng mới xếp một hàng. */
export function HomeNumbers({ listing, t }: { listing: ListingDetail; t: Translate }) {
  const { type, beds, baths, sqft, lotSqft, yearBuilt, stories, garageSpaces } = listing;
  const isLand = type === 'land';
  const numbers: [string, string | null][] = [
    [t('compare.beds'), isLand ? null : String(beds)],
    [t('compare.baths'), isLand ? null : String(baths)],
    [t('manage.fields.sqft'), sqft ? formatNumber(sqft) : null],
    // Đất và nhà không ghi garage vẫn có số để lấp dải này.
    [
      t('manage.fields.lotSqft'),
      lotSqft && (isLand || !garageSpaces) ? formatNumber(lotSqft) : null,
    ],
    [t('facts.garage'), garageSpaces ? String(garageSpaces) : null],
    [t('facts.stories'), stories ? String(stories) : null],
    [t('facts.yearBuilt'), yearBuilt ? String(yearBuilt) : null],
  ];
  return (
    <div className="@container w-full">
      <dl className="on-brand grid w-full grid-cols-3 gap-x-4 gap-y-6 rounded-2xl bg-brand px-5 py-6 text-brand-fg sm:px-8 @min-[46rem]:auto-cols-auto @min-[46rem]:grid-flow-col @min-[46rem]:grid-cols-none @min-[46rem]:gap-0 @min-[46rem]:px-3 @min-[46rem]:py-7">
        {numbers.map(([name, value]) =>
          value ? (
            <div
              key={name}
              className="flex min-w-0 flex-col-reverse justify-end gap-1 border-brand-border/50 @min-[46rem]:px-5 @min-[46rem]:not-first:border-s"
            >
              <dt className="text-small text-brand-muted">{name}</dt>
              <dd className="font-display text-price font-light">{value}</dd>
            </div>
          ) : null,
        )}
      </dl>
    </div>
  );
}
