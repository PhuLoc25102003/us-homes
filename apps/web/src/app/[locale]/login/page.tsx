import type { Metadata } from 'next';
import { connection } from 'next/server';
import { LoginForm } from '@/features/auth/components/login-form';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('login.title'), robots: { index: false, follow: false } };
}

export default async function LoginPage({ params }: { params: Promise<{ locale: string }> }) {
  // CSP của trang này cần nonce mới cho mỗi request, nên không được render tĩnh.
  await connection();
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-h1 font-semibold">{t('login.title')}</h1>
      <LoginForm />
    </div>
  );
}
