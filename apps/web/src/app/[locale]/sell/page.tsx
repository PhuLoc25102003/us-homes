import type { Metadata } from 'next';
import { SaleEstimate } from '@/components/common/sale-estimate';
import { SellPanel } from '@/features/seller-requests/components/sell-panel';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { routes } from '@/lib/routes';
import { alternatesFor } from '@/lib/seo';

const STEPS = ['send', 'compare', 'call'] as const;

export async function generateMetadata({ params }: PageProps<'/[locale]/sell'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return {
    title: t('sell.title'),
    description: t('sell.intro'),
    alternates: alternatesFor(locale, routes.sell),
  };
}

export default async function SellPage({ params }: PageProps<'/[locale]/sell'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return (
    <div className="flex flex-col gap-16 py-6 lg:gap-24 lg:py-16">
      <SellPanel titleAs="h1" t={t} />
      <SaleEstimate />
      <section aria-labelledby="steps-title">
        <h2 id="steps-title" className="mb-8 text-h1 font-medium tracking-tight">
          {t('sell.steps.title')}
        </h2>
        <ol className="grid gap-8 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step} className="border-t border-border-strong pt-5">
              <h3 className="text-h3 font-semibold">
                {index + 1}. {t(`sell.steps.${step}.title`)}
              </h3>
              <p className="mt-2 text-text-muted">{t(`sell.steps.${step}.text`)}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
