import type { Metadata } from 'next';
import { connection } from 'next/server';
import { AppLink } from '@/components/common/app-link';
import { AuthBody } from '@/features/auth/components/auth-body';
import { AuthHeading } from '@/features/auth/components/auth-heading';
import { TwoFactorForm } from '@/features/auth/components/two-factor-form';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/two-factor'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return {
    title: t('twoFactor.title'),
    robots: { index: false, follow: false },
  };
}

export default async function TwoFactorPage({ params }: PageProps<'/[locale]/two-factor'>) {
  // CSP của trang này cần nonce mới cho mỗi request, nên không được render tĩnh.
  await connection();
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return (
    <>
      <AuthHeading title={t('twoFactor.title')} />
      <AuthBody intro={t('twoFactor.intro')}>
        <TwoFactorForm />
        <p className="mt-6 text-small text-text-muted">
          <AppLink
            href={localePath(locale, routes.login)}
            className="inline-flex min-h-11 items-center font-medium text-text underline underline-offset-4"
          >
            {t('twoFactor.back')}
          </AppLink>
        </p>
      </AuthBody>
    </>
  );
}
