import type { Metadata } from 'next';
import { AreaBrowser } from '@/features/listings/components/area-browser';
import { HomeHero } from '@/features/listings/components/home-hero';
import { HomeSearch } from '@/features/listings/components/home-search';
import { NewestHomes } from '@/features/listings/components/newest-homes';
import { fetchHomePage } from '@/features/listings/queries';
import { publicApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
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
  const { featured, newest, areas, totalHomes } = await fetchHomePage(
    publicApi({ revalidate, tags: ['listings'] }),
  );
  return (
    <>
      <HomeHero featured={featured} locale={locale} t={t} />
      <HomeSearch locale={locale} t={t} />
      <NewestHomes homes={newest} totalHomes={totalHomes} locale={locale} t={t} />
      {/* Luôn có mốc `#areas` cho link ở header; một thành phố thì không cần danh sách. */}
      <div id="areas">{areas.length > 1 ? <AreaBrowser areas={areas} /> : null}</div>
    </>
  );
}
