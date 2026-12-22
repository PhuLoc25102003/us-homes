import { oauthErrorSchema } from '@homes/shared';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { AppLink } from '@/components/common/app-link';
import { LoginForm } from '@/features/auth/components/login-form';
import { PasskeyLogin } from '@/features/auth/components/passkey-login';
import { OAuthButtons } from '@/features/auth/components/oauth-buttons';
import { fetchOAuthProviders } from '@/features/auth/queries';
import { publicApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/login'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('login.title'), robots: { index: false, follow: false } };
}

export default async function LoginPage({ params, searchParams }: PageProps<'/[locale]/login'>) {
  // CSP của trang này cần nonce mới cho mỗi request, nên không được render tĩnh.
  await connection();
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const providers = await fetchOAuthProviders(publicApi({ revalidate: 300 }));
  const error = oauthErrorSchema.safeParse((await searchParams).error).data;
  return (
    <>
      <h1 className="rise-in font-display text-section font-light">{t('login.title')}</h1>
      <p className="mt-4 mb-8 text-text-muted">{t('login.intro')}</p>
      <OAuthButtons providers={providers} error={error} locale={locale} t={t} />
      <LoginForm />
      <PasskeyLogin />
      <p className="mt-8 border-t border-border pt-4 text-small text-text-muted">
        {t('login.noAccount')}{' '}
        <AppLink
          href={localePath(locale, routes.signup)}
          className="inline-flex min-h-11 items-center font-medium text-text underline underline-offset-4"
        >
          {t('nav.signup')}
        </AppLink>
      </p>
    </>
  );
}
