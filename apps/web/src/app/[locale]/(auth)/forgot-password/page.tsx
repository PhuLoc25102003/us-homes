import type { Metadata } from 'next';
import { connection } from 'next/server';
import { AppLink } from '@/components/common/app-link';
import { AuthBody } from '@/features/auth/components/auth-body';
import { AuthHeading } from '@/features/auth/components/auth-heading';
import { ForgotPasswordForm } from '@/features/auth/components/forgot-password-form';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/forgot-password'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return {
    title: t('forgotPassword.title'),
    robots: { index: false, follow: false },
  };
}

export default async function ForgotPasswordPage({
  params,
}: PageProps<'/[locale]/forgot-password'>) {
  // CSP của trang này cần nonce mới cho mỗi request, nên không được render tĩnh.
  await connection();
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return (
    <>
      <AuthHeading title={t('forgotPassword.title')} />
      <AuthBody intro={t('forgotPassword.intro')}>
        <ForgotPasswordForm />
        <p className="mt-6 text-small text-text-muted">
          <AppLink
            href={localePath(locale, routes.login)}
            className="inline-flex min-h-11 items-center font-medium text-text underline underline-offset-4"
          >
            {t('forgotPassword.back')}
          </AppLink>
        </p>
      </AuthBody>
    </>
  );
}
