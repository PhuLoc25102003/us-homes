import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Providers } from '@/components/common/providers';
import { SiteFooter } from '@/components/common/site-footer';
import { env } from '@/env';
import { LOCALES } from '@/lib/i18n/config';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import '../globals.css';
import { SiteHeader } from './_components/site-header';

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return {
    metadataBase: new URL(env.SITE_URL),
    title: { default: t('home.title'), template: `%s | ${t('site.name')}` },
    description: t('home.subtitle'),
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = await requireLocale(params);
  const { t, resources } = await getT(locale);
  return (
    <html lang={locale}>
      <body className="min-h-dvh bg-bg text-text">
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:m-2 focus:rounded-md focus:bg-surface focus:p-3"
        >
          {t('nav.skip')}
        </a>
        <Providers locale={locale} resources={resources}>
          <SiteHeader locale={locale} t={t} />
          <main id="content" className="mx-auto max-w-6xl px-4 py-6">
            {children}
          </main>
          <SiteFooter locale={locale} t={t} />
        </Providers>
      </body>
    </html>
  );
}
