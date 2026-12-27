import {
  buildBreadcrumbJsonLd,
  buildListingJsonLd,
  buildOpenHouseJsonLd,
  listingCardSchema,
  listingDetailSchema,
} from '@homes/shared';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { cache } from 'react';
import { AppLink } from '@/components/common/app-link';
import { JsonLd } from '@/components/common/json-ld';
import { Button } from '@/components/ui/button';
import { AgentCard } from '@/features/agents/components/agent-card';
import { ContactPanel } from '@/features/listings/components/contact-panel';
import { HomeAbout } from '@/features/listings/components/home-about';
import { HomeCost } from '@/features/listings/components/home-cost';
import { HomeFacts } from '@/features/listings/components/home-facts';
import { HomeLocation } from '@/features/listings/components/home-location';
import { HomeNav } from '@/features/listings/components/home-nav';
import { HomeNumbers } from '@/features/listings/components/home-numbers';
import { HomeRooms } from '@/features/listings/components/home-rooms';
import { HomeStage } from '@/features/listings/components/home-stage';
import { ShareButton } from '@/features/listings/components/share-button';
import { OpenHouses } from '@/features/listings/components/open-houses';
import { PriceHistory } from '@/features/listings/components/price-history';
import { RememberHome } from '@/features/listings/components/recent-homes';
import { SaveButton } from '@/features/listings/components/save-button';
import { SimilarHomes } from '@/features/listings/components/similar-homes';
import { fetchSimilarHomes } from '@/features/listings/queries';
import { toHttpError } from '@/lib/api/http-error';
import { publicApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { absoluteUrl, alternatesFor, SHARE_IMAGE } from '@/lib/seo';
import { formatUsd } from '@/lib/utils';

type Props = PageProps<'/[locale]/homes/[state]/[city]/[slug]/[id]'>;

const NOT_FOUND = 404;

/**
 * Không dựng trước trang nào lúc build (build không cần API). Trang được dựng ở lượt xem đầu tiên
 * rồi cache theo `revalidate` của `publicApi` (ISR). Bỏ hàm này thì route thành động.
 */
export function generateStaticParams() {
  return [];
}

/** `cache` gộp lần gọi của `generateMetadata` và trang thành một request. */
const getListing = cache(async (id: string) => {
  const { data, error, response } = await publicApi({
    revalidate: 300,
    tags: ['listings', `listing:${id}`],
  }).GET('/api/v1/listings/{id}', { params: { path: { id } } });
  if (response.status === NOT_FOUND) return null;
  if (!data) throw toHttpError(response.status, error);
  // Điền giá trị mặc định cho trường mới: bản trong cache có thể có từ trước lần deploy này.
  return listingDetailSchema.parse(data.data);
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const locale = await requireLocale(params);
  const listing = await getListing(id);
  if (!listing) return {};
  const { t } = await getT(locale);
  const address = `${listing.addressLine}, ${listing.city}, ${listing.state} ${listing.postalCode}`;
  const title = `${address} | ${formatUsd(listing.priceUsd)}`;
  const [cover] = listing.photos;
  const description = `${t('listing.beds', { count: listing.beds })}, ${t('listing.baths', { count: listing.baths })}. ${listing.description.slice(0, 140)}`;
  return {
    title,
    description,
    alternates: alternatesFor(locale, routes.listing(listing)),
    openGraph: {
      siteName: t('site.name'),
      type: 'website',
      title,
      description,
      images: [cover?.url ?? SHARE_IMAGE],
    },
    // Nhà đã bán hoặc gỡ vẫn giữ trang nhưng không cần Google lập chỉ mục.
    ...(listing.status === 'sold' || listing.status === 'off_market'
      ? { robots: { index: false, follow: true } }
      : {}),
  };
}

export default async function ListingPage({ params }: Props) {
  const { id, state, city, slug } = await params;
  const locale = await requireLocale(params);
  const listing = await getListing(id);
  if (!listing) notFound();

  // Một nhà một URL: sai slug (đổi địa chỉ, gõ tay) thì 308 về URL chuẩn.
  const canonical = routes.listing(listing);
  if (canonical !== `/homes/${state}/${city}/${slug}/${id}`) {
    permanentRedirect(localePath(locale, canonical));
  }

  const [{ t }, similar] = await Promise.all([
    getT(locale),
    fetchSimilarHomes(id, publicApi({ revalidate: 300, tags: ['listings'] })),
  ]);
  const address = `${listing.addressLine}, ${listing.city}, ${listing.state} ${listing.postalCode}`;
  // Chỉ gửi xuống trình duyệt phần mà bản đồ cần, không gửi mô tả và ảnh lần nữa.
  const card = listingCardSchema.parse(listing);
  const isOnMarket = listing.status === 'active' || listing.status === 'pending';
  const crumbs = [
    { name: t('listing.breadcrumbHome'), url: absoluteUrl(locale, routes.home) },
    { name: t('search.title'), url: absoluteUrl(locale, routes.homes) },
    {
      name: `${listing.city}, ${listing.state}`,
      url: absoluteUrl(locale, routes.area(state, city)),
    },
    { name: listing.addressLine, url: absoluteUrl(locale, canonical) },
  ];

  return (
    <article
      data-full-bleed="inset"
      data-sheets
      className="flex flex-col gap-6 pb-16 lg:gap-12 lg:pb-24"
    >
      <RememberHome id={listing.id} />
      <JsonLd data={buildListingJsonLd(listing, absoluteUrl(locale, canonical))} />
      <JsonLd data={buildBreadcrumbJsonLd(crumbs)} />
      {listing.openHouses.map((openHouse) => (
        <JsonLd
          key={openHouse.id}
          data={buildOpenHouseJsonLd(openHouse, listing, {
            url: absoluteUrl(locale, canonical),
            name: t('openHouse.eventName', { address: listing.addressLine }),
          })}
        />
      ))}
      <HomeStage
        listingId={listing.id}
        photos={listing.photos}
        address={address}
        bar={<HomeNumbers listing={listing} t={t} />}
      >
        <div className="flex items-start justify-between gap-4 max-lg:px-3 lg:-mx-2 lg:gutter">
          <nav aria-label="Breadcrumb" className="max-lg:ps-2">
            <ol className="flex flex-wrap gap-x-2">
              {crumbs.slice(0, -1).map((crumb, index) => (
                // Màn hẹp chỉ cần lối về thành phố.
                <li key={crumb.url} className="flex items-center gap-x-2 max-sm:not-last:hidden">
                  {index > 0 ? (
                    <span aria-hidden className="max-sm:hidden">
                      /
                    </span>
                  ) : null}
                  <AppLink
                    href={crumb.url}
                    className="inline-flex min-h-11 items-center underline underline-offset-4"
                  >
                    {crumb.name}
                  </AppLink>
                </li>
              ))}
            </ol>
          </nav>
          <div className="flex gap-2">
            <ShareButton url={absoluteUrl(locale, canonical)} title={address} />
            <SaveButton listing={card} />
          </div>
        </div>
        <h1 className="mt-4 px-5 text-center transition-opacity duration-500 group-data-clear/stage:opacity-0 lg:px-44">
          <span className="block font-display text-hero font-light text-balance break-words">
            {listing.addressLine}
          </span>{' '}
          <span className="mt-3 block text-h2 lg:mt-5">
            {listing.city}, {listing.state} {listing.postalCode}
          </span>
        </h1>
      </HomeStage>

      <div className="gutter grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
        <div className="flex min-w-0 flex-col gap-6">
          <OpenHouses openHouses={listing.openHouses} />
          <HomeAbout listing={listing} t={t} />
          <HomeFacts listing={listing} locale={locale} t={t} />
          <HomeRooms listing={listing} t={t} />
          <div id="costs">
            <HomeCost home={card} />
          </div>
          <PriceHistory
            events={listing.priceHistory}
            now={isOnMarket ? new Date().toISOString() : null}
            t={t}
          />
          <HomeLocation listing={card} address={address} />
          {/* Quy định IDX của MLS bắt buộc hiển thị nguồn và môi giới niêm yết. */}
          <p className="text-small text-text-muted">
            {/* Nhà agent tự nhập không có nguồn dữ liệu nào khác ngoài công ty môi giới. */}
            {listing.attribution.source === 'manual'
              ? ''
              : t('listing.attribution', { source: listing.attribution.source })}{' '}
            {listing.attribution.listingBrokerage
              ? t('listing.brokerage', { name: listing.attribution.listingBrokerage })
              : ''}{' '}
            {t('listing.updated', {
              date: new Date(listing.attribution.updatedAt).toLocaleDateString(locale),
            })}
          </p>
          {/* Màn hẹp: form nằm xa phía dưới, nút này dính ở đáy cho tới khi tới form. */}
          <div className="sticky bottom-0 z-10 -mx-(--gutter) gutter border-t border-border bg-bg py-3 lg:hidden">
            <Button asChild className="w-full">
              <a href="#contact">{t('contact.title')}</a>
            </Button>
          </div>
        </div>

        <aside className="flex flex-col gap-4">
          <AgentCard agent={listing.agent} locale={locale} t={t} />
          <div id="contact">
            <ContactPanel listingId={listing.id} />
          </div>
          <p className="text-small text-text-muted">{t('contact.wireWarning')}</p>
          <HomeNav listing={listing} t={t} />
        </aside>
      </div>

      <div className="gutter empty:hidden">
        <SimilarHomes
          homes={similar}
          title={t('listing.similar', { city: listing.city })}
          areaHref={localePath(locale, routes.area(state, city))}
          areaLabel={t('area.title', { place: `${listing.city}, ${listing.state}` })}
        />
      </div>
    </article>
  );
}
