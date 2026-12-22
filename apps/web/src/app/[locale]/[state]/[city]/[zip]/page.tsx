import { MIN_LISTINGS_TO_INDEX, zipSchema } from '@homes/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AreaHomes } from '@/features/listings/components/area-homes';
import { fetchArea } from '@/features/listings/queries';
import { publicApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { routes } from '@/lib/routes';
import { alternatesFor } from '@/lib/seo';

type Props = PageProps<'/[locale]/[state]/[city]/[zip]'>;

const US_STATE = /^[a-z]{2}$/;

/**
 * Không dựng trước trang nào lúc build (build không cần API). Trang được dựng ở lượt xem đầu tiên
 * rồi cache theo `revalidate` của `publicApi` (ISR). Bỏ hàm này thì route thành động.
 */
export function generateStaticParams() {
  return [];
}

async function loadArea(params: Props['params']) {
  const { state, city, zip } = await params;
  if (!US_STATE.test(state) || !zipSchema.safeParse(zip).success) notFound();
  return fetchArea(state, city, zip, publicApi({ revalidate: 300, tags: ['listings'] }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { state, city, zip } = await params;
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const { place, listings } = await loadArea(params);
  return {
    title: t('area.title', { place }),
    description: t('area.description', { place }),
    alternates: alternatesFor(locale, routes.area(state, city, zip)),
    ...(listings.length < MIN_LISTINGS_TO_INDEX ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function ZipPage({ params }: Props) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return <AreaHomes area={await loadArea(params)} locale={locale} t={t} />;
}
