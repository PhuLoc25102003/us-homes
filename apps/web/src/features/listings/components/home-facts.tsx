import type { ListingDetail } from '@homes/shared';
import { SHEET } from '@/components/common/frame';
import type { Translate } from '@/lib/i18n/server';
import { formatNumber, formatUsd } from '@/lib/utils';

const DAY_MS = 86_400_000;
const daysSince = (iso: string) =>
  Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS));

/** Thông tin của căn nhà. Mục nào không có dữ liệu thì không hiện, không ghi "không rõ". */
export function HomeFacts({ listing, t }: { listing: ListingDetail; t: Translate }) {
  const { type, priceUsd, sqft, lotSqft, yearBuilt, hoaMonthlyUsd, propertyTaxYearlyUsd } = listing;
  const isOnMarket = listing.status === 'active' || listing.status === 'pending';
  const facts: [string, string | null][] = [
    [t('facts.type'), t(`filters.types.${type}`)],
    [t('facts.yearBuilt'), yearBuilt ? String(yearBuilt) : null],
    [t('facts.pricePerSqft'), sqft ? formatUsd(priceUsd / sqft) : null],
    [t('facts.lot'), lotSqft ? t('listing.sqft', { value: formatNumber(lotSqft) }) : null],
    [
      t('facts.hoa'),
      hoaMonthlyUsd ? t('facts.monthly', { price: formatUsd(hoaMonthlyUsd) }) : null,
    ],
    [
      t('facts.tax'),
      propertyTaxYearlyUsd ? t('facts.yearly', { price: formatUsd(propertyTaxYearlyUsd) }) : null,
    ],
    [
      t('facts.listed'),
      isOnMarket ? t('facts.days', { count: daysSince(listing.listedAt) }) : null,
    ],
  ];
  return (
    <section aria-labelledby="facts-title" className={SHEET}>
      <h2 id="facts-title" className="font-display text-h1 font-light text-balance">
        {t('facts.title')}
      </h2>
      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3">
        {facts.map(([name, value]) =>
          value ? (
            <div key={name}>
              <dt className="text-small text-text-muted">{name}</dt>
              <dd className="mt-0.5 text-h3 font-semibold">{value}</dd>
            </div>
          ) : null,
        )}
      </dl>
    </section>
  );
}
