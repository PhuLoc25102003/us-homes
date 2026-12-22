import type { Metadata } from 'next';
import { connection } from 'next/server';
import { AppLink } from '@/components/common/app-link';
import { SignupForm } from '@/features/auth/components/signup-form';
import { OAuthButtons } from '@/features/auth/components/oauth-buttons';
import { fetchOAuthProviders } from '@/features/auth/queries';
import { publicApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/signup'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('signup.title'), robots: { index: false, follow: false } };
}

export default async function SignupPage({ params }: PageProps<'/[locale]/signup'>) {
  // CSP của trang này cần nonce mới cho mỗi request, nên không được render tĩnh.
  await connection();
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const providers = await fetchOAuthProviders(publicApi({ revalidate: 300 }));
  return (
    <>
      <h1 className="rise-in font-display text-section font-light">{t('signup.title')}</h1>
      <p className="mt-4 mb-8 text-text-muted">{t('signup.intro')}</p>
      <OAuthButtons providers={providers} locale={locale} t={t} />
      <SignupForm />
      <p className="mt-8 border-t border-border pt-4 text-small text-text-muted">
        {t('signup.haveAccount')}{' '}
        <AppLink
          href={localePath(locale, routes.login)}
          className="inline-flex min-h-11 items-center font-medium text-text underline underline-offset-4"
        >
          {t('nav.login')}
        </AppLink>
      </p>
    </>
  );
}
