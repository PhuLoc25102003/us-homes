import { oauthErrorSchema } from '@homes/shared';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { LoginForm } from '@/features/auth/components/login-form';
import { OAuthErrorNote } from '@/features/auth/components/oauth-error-note';
import { fetchOAuthProviders } from '@/features/auth/queries';
import { redirectSignedIn } from '@/features/auth/redirect-signed-in';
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
  const { error: errorCode, step } = await searchParams;
  const error = oauthErrorSchema.safeParse(errorCode).data;
  // Còn lỗi của Google, Apple thì để người dùng đọc đã.
  if (!error) await redirectSignedIn(locale);
  const providers = await fetchOAuthProviders(publicApi({ revalidate: 300 }));
  return (
    <>
      {error ? <OAuthErrorNote error={error} t={t} /> : null}
      <LoginForm isContinuing={step === '2'} providers={providers} />
    </>
  );
}
