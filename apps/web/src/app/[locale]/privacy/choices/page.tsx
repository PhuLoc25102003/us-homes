import type { Metadata } from 'next';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { alternatesFor } from '@/lib/seo';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('legal.choices'), alternates: alternatesFor(locale, '/privacy/choices') };
}

/** Placeholder: thay bằng văn bản đã được luật sư duyệt trước khi ra mắt (CCPA, TCPA, Fair Housing). */
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return (
    <div className="flex max-w-[65ch] flex-col gap-4">
      <h1 className="text-h1 font-semibold">{t('legal.choices')}</h1>
      <p className="text-text-muted">{t('legal.placeholder')}</p>
      <p>{t('legal.gpc')}</p>
    </div>
  );
}
