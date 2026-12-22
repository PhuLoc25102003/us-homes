import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AppLink } from '@/components/common/app-link';
import { ListingCard } from '@/features/listings/components/listing-card';
import { ListingGrid } from '@/features/listings/components/listing-grid';
import { serializeSearch } from '@/features/listings/search-params';
import { publicApi } from '@/lib/api/server';
import { toHttpError } from '@/lib/api/http-error';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { alternatesFor } from '@/lib/seo';

type Props = PageProps<'/[locale]/[state]/[city]'>;

/** Trang khu vực chỉ được lập chỉ mục khi đủ nhà, tránh trang mỏng (thin content). */
const MIN_LISTINGS_TO_INDEX = 3;
const US_STATE = /^[a-z]{2}$/;

/**
 * Không dựng trước trang nào lúc build (build không cần API). Trang được dựng ở lượt xem đầu tiên
 * rồi cache theo `revalidate` của `publicApi` (ISR). Bỏ hàm này thì route thành động.
 */
export function generateStaticParams() {
  return [];
}

/** Dùng khi chưa từng có nhà ở thành phố đó, nên không có tên thật để lấy. */
const titleCase = (slug: string) =>
  slug
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

async function loadArea(state: string, city: string) {
  if (!US_STATE.test(state)) notFound();
  const api = publicApi({ revalidate: 300, tags: ['listings', `area:${state}:${city}`] });
  const name = await api.GET('/api/v1/listings/areas/{state}/{city}', {
    params: { path: { state, city } },
  });
  if (!name.data) throw toHttpError(name.response.status, name.error);
  const cityName = name.data.data?.city ?? titleCase(city);
  const { data, error, response } = await api.GET('/api/v1/listings', {
    params: {
      query: {
        state: state.toUpperCase(),
        city: cityName,
        status: 'active',
        sort: 'newest',
        limit: 24,
      },
    },
  });
  if (!data) throw toHttpError(response.status, error);
  return { cityName, stateCode: state.toUpperCase(), listings: data.data };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { state, city } = await params;
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const { cityName, stateCode, listings } = await loadArea(state, city);
  const place = `${cityName}, ${stateCode}`;
  return {
    title: t('area.title', { place }),
    description: t('area.description', { place }),
    alternates: alternatesFor(locale, routes.area(state, city)),
    ...(listings.length < MIN_LISTINGS_TO_INDEX ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function AreaPage({ params }: Props) {
  const { state, city } = await params;
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const { cityName, stateCode, listings } = await loadArea(state, city);
  const place = `${cityName}, ${stateCode}`;
  const searchHref = localePath(locale, serializeSearch(routes.homes, { state, city: cityName }));

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-h1 font-semibold">{t('area.title', { place })}</h1>
      {listings.length === 0 ? (
        <p className="text-text-muted">{t('search.emptyHint')}</p>
      ) : (
        <ListingGrid>
          {listings.map((home, index) => (
            <li key={home.id}>
              <ListingCard listing={home} priority={index < 3} />
            </li>
          ))}
        </ListingGrid>
      )}
      <AppLink href={searchHref} className="inline-flex min-h-11 items-center underline">
        {t('search.loadMore')}
      </AppLink>
    </div>
  );
}
