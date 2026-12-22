import type { Metadata } from 'next';
import { EmptyState, ErrorState } from '@/components/common/state-views';
import { AreaDirectory } from '@/features/listings/components/area-directory';
import { fetchCities } from '@/features/listings/queries';
import { publicApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT, type Translate } from '@/lib/i18n/server';
import { routes } from '@/lib/routes';
import { alternatesFor } from '@/lib/seo';

/** Như trang chủ: trang dựng lúc API lỗi tự sửa sau khoảng một phút. */
export const revalidate = 60;

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/areas'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return {
    title: t('area.allTitle'),
    description: t('area.allDescription'),
    alternates: alternatesFor(locale, routes.areas),
  };
}

export default async function AreasPage({ params }: PageProps<'/[locale]/areas'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return (
    <div
      data-full-bleed="below-header"
      className="gutter flex flex-col gap-8 py-10 lg:gap-12 lg:py-16"
    >
      <h1 className="font-display text-section font-light text-balance">{t('area.allTitle')}</h1>
      <Areas t={t} />
    </div>
  );
}

async function Areas({ t }: { t: Translate }) {
  const cities = await fetchCities(publicApi({ revalidate, tags: ['listings'] }));
  if (!cities) {
    return <ErrorState title={t('area.errorTitle')} description={t('home.errorHint')} />;
  }
  if (cities.length === 0) {
    return <EmptyState title={t('home.emptyTitle')} description={t('home.emptyHint')} />;
  }
  return <AreaDirectory cities={cities} />;
}
