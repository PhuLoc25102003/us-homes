import type { Metadata } from 'next';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { routes } from '@/lib/routes';
import { alternatesFor } from '@/lib/seo';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/privacy'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('legal.privacy'), alternates: alternatesFor(locale, routes.privacy) };
}

/** Placeholder: thay bằng văn bản đã được luật sư duyệt trước khi ra mắt (CCPA, TCPA, Fair Housing). */
export default async function Page({ params }: PageProps<'/[locale]/privacy'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return (
    <div className="flex max-w-[65ch] flex-col gap-4">
      <h1 className="font-display text-city font-light text-balance">{t('legal.privacy')}</h1>
      <p className="text-text-muted">{t('legal.placeholder')}</p>
      <p>{t('legal.gpc')}</p>
      <p>{t('legal.photo')}</p>
    </div>
  );
}
