import { featuresIn, type FeatureGroup, type ListingDetail } from '@homes/shared';
import { SHEET } from '@/components/common/frame';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { formatNumber, formatUsd } from '@/lib/utils';
import { missingFacts, type MissingFact } from '../home-details';

const DAY_MS = 86_400_000;
const daysSince = (iso: string) =>
  Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS));

const MISSING_LABEL: Record<MissingFact, string> = {
  yearBuilt: 'manage.fields.yearBuilt',
  roofYear: 'manage.fields.roofYear',
  heating: 'features.groups.heating',
  cooling: 'features.groups.cooling',
  parking: 'features.groups.parking',
  hoa: 'facts.hoa',
};

/** Dấu ngăn các mục: tiếng Trung và tiếng Ả Rập có dấu phẩy riêng. */
const COMMA: Partial<Record<Locale, string>> = { zh: '、', ar: '، ' };

type Fact = [name: string, value: string | null];

/** Mọi thông tin của căn nhà, chia nhóm. Mục và nhóm nào không có dữ liệu thì không hiện. */
export function HomeFacts({
  listing,
  locale,
  t,
}: {
  listing: ListingDetail;
  locale: Locale;
  t: Translate;
}) {
  const { type, priceUsd, sqft, lotSqft, hoaMonthlyUsd, propertyTaxYearlyUsd, features } = listing;
  const isOnMarket = listing.status === 'active' || listing.status === 'pending';
  const number = (value: number | null) => (value === null ? null : String(value));
  const group = (name: FeatureGroup, label = t(`features.groups.${name}`)): Fact => [
    label,
    featuresIn(features, name)
      .map((feature) => t(`features.names.${feature}`))
      .join(COMMA[locale] ?? ', ') || null,
  ];

  const sections: { name: string; facts: Fact[] }[] = [
    {
      name: t('facts.sections.inside'),
      facts: [
        [t('facts.stories'), number(listing.stories)],
        group('interior', t('manage.sections.features')),
        group('flooring'),
        group('basement'),
      ],
    },
    { name: t('facts.sections.kitchen'), facts: [group('kitchen'), group('laundry')] },
    {
      name: t('facts.sections.comfort'),
      facts: [group('heating'), group('cooling'), group('utilities')],
    },
    {
      name: t('facts.sections.outside'),
      facts: [
        [t('facts.lot'), lotSqft ? t('listing.sqft', { value: formatNumber(lotSqft) }) : null],
        [t('facts.garage'), number(listing.garageSpaces)],
        group('parking'),
        group('outdoors'),
        group('views'),
      ],
    },
    {
      name: t('facts.sections.building'),
      facts: [
        [t('facts.type'), t(`filters.types.${type}`)],
        [t('facts.yearBuilt'), number(listing.yearBuilt)],
        [t('facts.renovated'), number(listing.renovatedYear)],
        // Mái có từ lúc xây thì không phải mái đã thay.
        [
          t('facts.roofYear'),
          number(listing.roofYear === listing.yearBuilt ? null : listing.roofYear),
        ],
        group('roof'),
        group('exterior'),
        group('access'),
      ],
    },
    {
      name: t('facts.sections.money'),
      facts: [
        [t('facts.pricePerSqft'), sqft ? formatUsd(priceUsd / sqft) : null],
        [
          t('facts.hoa'),
          hoaMonthlyUsd ? t('facts.monthly', { price: formatUsd(hoaMonthlyUsd) }) : null,
        ],
        group('hoa'),
        [
          t('facts.tax'),
          propertyTaxYearlyUsd
            ? t('facts.yearly', { price: formatUsd(propertyTaxYearlyUsd) })
            : null,
        ],
        [
          t('facts.listed'),
          isOnMarket ? t('facts.days', { count: daysSince(listing.listedAt) }) : null,
        ],
      ],
    },
  ];
  const missing = isOnMarket ? missingFacts(listing) : [];

  return (
    <section aria-labelledby="facts-title" className={SHEET}>
      <h2 id="facts-title" className="font-display text-h1 font-light text-balance">
        {t('facts.title')}
      </h2>
      <div className="mt-6">
        {sections.map(({ name, facts }) => {
          const known = facts.filter(([, value]) => value !== null);
          return known.length > 0 ? (
            <div
              key={name}
              className="grid gap-x-8 gap-y-4 border-t border-border py-6 last:pb-0 sm:grid-cols-[10rem_minmax(0,1fr)]"
            >
              <h3 className="text-h3 font-semibold text-balance">{name}</h3>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
                {known.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-small text-text-muted">{label}</dt>
                    <dd className="mt-0.5 font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null;
        })}
      </div>
      {missing.length > 0 ? (
        <p className="mt-6 rounded-xl bg-surface-muted px-5 py-3">
          {t('facts.missing', { items: missing.map((fact) => t(MISSING_LABEL[fact])) })}{' '}
          <a
            href="#contact"
            className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4"
          >
            {t('facts.ask')}
          </a>
        </p>
      ) : null}
    </section>
  );
}
