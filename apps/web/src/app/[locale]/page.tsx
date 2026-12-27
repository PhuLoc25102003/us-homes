import type { Metadata } from 'next';
import { HomeAgents } from '@/features/agents/components/home-agents';
import { fetchAgents } from '@/features/agents/queries';
import { AreaBrowser } from '@/features/listings/components/area-browser';
import { HomeHero } from '@/features/listings/components/home-hero';
import { HomeSearch } from '@/features/listings/components/home-search';
import { NearbyHomes } from '@/features/listings/components/nearby-homes';
import { RecentHomes } from '@/features/listings/components/recent-homes';
import { NewestHomes } from '@/features/listings/components/newest-homes';
import { pickOpening } from '@/features/listings/opening';
import { fetchHomePage } from '@/features/listings/queries';
import { SellLoginHint } from '@/features/auth/components/sell-login-hint';
import { SellPanel } from '@/features/seller-requests/components/sell-panel';
import { publicApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { alternatesFor } from '@/lib/seo';

/** Ngắn để trang dựng lúc API lỗi (cả lúc build) tự sửa sau khoảng một phút. */
export const revalidate = 60;

export async function generateMetadata({ params }: PageProps<'/[locale]'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  return { alternates: alternatesFor(locale, routes.home) };
}

export default async function HomePage({ params }: PageProps<'/[locale]'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const [{ newest, more, areas, totalAreas, totalHomes }, agents] = await Promise.all([
    fetchHomePage(publicApi({ revalidate, tags: ['listings'] })),
    fetchAgents(publicApi({ revalidate, tags: ['agents', 'listings'] })),
  ]);
  const opening = pickOpening(more, newest ?? [], (home) =>
    localePath(locale, routes.listing(home)),
  );
  return (
    <>
      <HomeHero homes={opening} locale={locale} t={t}>
        <HomeSearch locale={locale} t={t} />
      </HomeHero>
      <div className="flex flex-col gap-22 pt-12 pb-22 lg:gap-34 lg:pt-20 lg:pb-34">
        <NearbyHomes areas={areas} below={newest?.map(({ id }) => id) ?? []} />
        <NewestHomes homes={newest} totalHomes={totalHomes} locale={locale} t={t} />
        {/* Nằm dưới: xem một căn rồi bấm Back thì mục này mới hiện ra, không được đẩy hai mục trên. */}
        <RecentHomes />
        {/* Một thành phố thì không cần danh sách. */}
        {areas.length > 1 ? (
          <AreaBrowser areas={areas} totalAreas={totalAreas} locale={locale} t={t} />
        ) : null}
        <section aria-labelledby="sell-title" className="gutter">
          <SellPanel titleAs="h2" t={t}>
            <SellLoginHint />
          </SellPanel>
        </section>
        <HomeAgents agents={agents} locale={locale} t={t} />
      </div>
    </>
  );
}
