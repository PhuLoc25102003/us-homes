import type { Metadata } from 'next';
import { Providers } from '@/components/common/providers';
import { SiteFooter } from '@/components/common/site-footer';
import { env } from '@/env';
import { fetchSiteBrokerage } from '@/features/agents/queries';
import { publicApi } from '@/lib/api/server';
import { fontVariables } from '@/lib/fonts';
import { LOCALES } from '@/lib/i18n/config';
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
  const { t, resources } = await getT(locale);
  const brokerage = await fetchSiteBrokerage(publicApi(BROKERAGE_CACHE));
  return (
    // Script trong `head` có thể thêm `data-theme` trước khi React chạy.
    <html lang={locale} className={fontVariables} suppressHydrationWarning>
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
        <Providers locale={locale} resources={resources}>
          <SiteHeader locale={locale} t={t} />
          {/* Trang có phần tràn viền đặt `data-full-bleed` ở phần đầu trang để bỏ khung giữa. */}
          <main
            id="content"
            className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 has-[[data-full-bleed]]:max-w-none has-[[data-full-bleed]]:p-0"
          >
            {children}
          </main>
          <SiteFooter brokerage={brokerage} locale={locale} t={t} />
        </Providers>
      </body>
    </html>
  );
}
