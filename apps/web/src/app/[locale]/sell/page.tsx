import type { Metadata } from 'next';
import { SaleEstimate } from '@/components/common/sale-estimate';
import { SellLoginHint } from '@/features/auth/components/sell-login-hint';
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
      <SellPanel titleAs="h1" t={t}>
        <SellLoginHint />
      </SellPanel>
      <SaleEstimate />
      <section aria-labelledby="steps-title">
        <h2 id="steps-title" className="mb-8 font-display text-city font-light text-balance">
          {t('sell.steps.title')}
        </h2>
        <ol className="grid gap-5 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li
              key={step}
              className="flex gap-5 rounded-2xl bg-surface p-6 md:flex-col md:gap-8 lg:p-8"
            >
              <span aria-hidden className="font-display text-city font-light text-primary">
                {index + 1}
              </span>
              <div>
                <h3 className="text-h3 font-semibold">{t(`sell.steps.${step}.title`)}</h3>
                <p className="mt-2 text-text-muted">{t(`sell.steps.${step}.text`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
