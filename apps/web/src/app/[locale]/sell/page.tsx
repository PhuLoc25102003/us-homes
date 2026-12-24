import type { Metadata } from 'next';
import { SaleEstimate } from '@/components/common/sale-estimate';
import { SellLoginHint } from '@/features/auth/components/sell-login-hint';
import { SellPanel } from '@/features/seller-requests/components/sell-panel';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { routes } from '@/lib/routes';
import { alternatesFor } from '@/lib/seo';
import { cn } from '@/lib/utils';

const STEPS = [
  { step: 'send', tone: 'bg-surface' },
  { step: 'compare', tone: 'bg-primary-soft' },
  { step: 'call', tone: 'bg-primary text-primary-fg' },
] as const;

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
        {/* Ba ô liền nhau như phần nhà mới nhất ở trang chủ. */}
        <ol className="grid gap-1.5 overflow-clip rounded-2xl md:grid-cols-3 lg:gap-2">
          {STEPS.map(({ step, tone }, index) => (
            <li key={step} className={cn('flex gap-5 p-6 md:flex-col md:gap-12 lg:p-8', tone)}>
              <span aria-hidden className="font-display text-section font-light">
                {index + 1}
              </span>
              <div>
                <h3 className="text-h3 font-semibold">{t(`sell.steps.${step}.title`)}</h3>
                <p className="mt-2">{t(`sell.steps.${step}.text`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
