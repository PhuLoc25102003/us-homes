import type { Metadata } from 'next';
import { GpcStatus } from '@/components/common/gpc-status';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { routes } from '@/lib/routes';
import { alternatesFor } from '@/lib/seo';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/privacy/choices'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('legal.choices'), alternates: alternatesFor(locale, routes.privacyChoices) };
}

/** Placeholder: thay bằng văn bản đã được luật sư duyệt trước khi ra mắt (CCPA, TCPA, Fair Housing). */
export default async function Page({ params }: PageProps<'/[locale]/privacy/choices'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return (
    <div className="flex max-w-[65ch] flex-col gap-4">
      <h1 className="font-display text-city font-light text-balance">{t('legal.choices')}</h1>
      <p className="text-text-muted">{t('legal.placeholder')}</p>
      <p>{t('legal.gpc')}</p>
      <GpcStatus />
    </div>
  );
}
