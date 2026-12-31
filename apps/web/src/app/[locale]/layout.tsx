import type { Metadata } from 'next';
import { Providers } from '@/components/common/providers';
import { SiteFooter } from '@/components/common/site-footer';
import { env } from '@/env';
import { fetchSiteBrokerage } from '@/features/agents/queries';
import { AuthDialog } from '@/features/auth/components/auth-dialog';
import { fetchOAuthProviders } from '@/features/auth/queries';
import { fetchCities } from '@/features/listings/queries';
import { publicApi } from '@/lib/api/server';
import { fontVariables } from '@/lib/fonts';
import { LOCALES, textsFor } from '@/lib/i18n/config';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { SHARE_IMAGE } from '@/lib/seo';
import { THEME_SCRIPT } from '@/lib/theme';
import '../globals.css';
import { SiteHeader } from './_components/site-header';

/** Tên công ty và giấy phép hiếm khi đổi. */
const BROKERAGE_CACHE = { revalidate: 300, tags: ['brokerage'] };

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<'/[locale]'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return {
    metadataBase: new URL(env.SITE_URL),
    title: { default: t('home.title'), template: `%s | ${t('site.name')}` },
    description: t('home.subtitle'),
    openGraph: { siteName: t('site.name'), type: 'website', images: [SHARE_IMAGE] },
    twitter: { card: 'summary_large_image' },
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const locale = await requireLocale(params);
  const { t, resources, dir } = await getT(locale);
  const [brokerage, providers, areas] = await Promise.all([
    fetchSiteBrokerage(publicApi(BROKERAGE_CACHE)),
    fetchOAuthProviders(publicApi({ revalidate: 300 })),
    fetchCities(publicApi({ revalidate: 300, tags: ['listings'] })),
  ]);
  return (
    // Script trong `head` có thể thêm `data-theme` trước khi React chạy.
    <html lang={locale} dir={dir} className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="group/body flex min-h-dvh flex-col bg-bg font-sans text-text">
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:text-text focus:m-2 focus:rounded-md focus:bg-surface focus:p-3"
        >
          {t('nav.skip')}
        </a>
        <Providers locale={locale} resources={textsFor(true, resources)}>
          <SiteHeader locale={locale} t={t} hasAreas={areas?.length !== 1} />
          {/* Trang có phần tràn viền đặt `data-full-bleed` ở phần đầu trang để bỏ lề. */}
          <main
            id="content"
            className="gutter w-full flex-1 py-8 has-[[data-full-bleed]]:p-0 has-data-work-area:flex has-data-work-area:flex-col print:block!"
          >
            {children}
          </main>
          <SiteFooter brokerage={brokerage} areas={areas ?? []} locale={locale} t={t} />
          <AuthDialog providers={providers} />
        </Providers>
      </body>
    </html>
  );
}
