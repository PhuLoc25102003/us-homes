import type { Metadata } from 'next';
import { connection } from 'next/server';
import { SignupForm } from '@/features/auth/components/signup-form';
import { fetchOAuthProviders } from '@/features/auth/queries';
import { redirectSignedIn } from '@/features/auth/redirect-signed-in';
import { publicApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/signup'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('signup.title'), robots: { index: false, follow: false } };
}

export default async function SignupPage({ params, searchParams }: PageProps<'/[locale]/signup'>) {
  // CSP của trang này cần nonce mới cho mỗi request, nên không được render tĩnh.
  await connection();
  await redirectSignedIn(await requireLocale(params));
  const providers = await fetchOAuthProviders(publicApi({ revalidate: 300 }));
  return <SignupForm isContinuing={(await searchParams).step === '2'} providers={providers} />;
}
