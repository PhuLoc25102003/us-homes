import { oauthErrorSchema } from '@homes/shared';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { LoginForm } from '@/features/auth/components/login-form';
import { PasskeyLogin } from '@/features/auth/components/passkey-login';
import { OAuthButtons } from '@/features/auth/components/oauth-buttons';
import { AuthSwitch } from '@/features/auth/components/auth-entry';
import { AuthBody } from '@/features/auth/components/auth-body';
import { fetchOAuthProviders } from '@/features/auth/queries';
import { publicApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';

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
      <AuthBody intro={t('login.intro')}>
        <h1 className="sr-only">{t('login.title')}</h1>
        <OAuthButtons providers={providers} error={error} locale={locale} t={t} />
        <LoginForm />
        <PasskeyLogin />
        <AuthSwitch to="signup" />
      </AuthBody>
    </>
  );
}
