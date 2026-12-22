import type { Metadata } from 'next';
import { connection } from 'next/server';
import { AppLink } from '@/components/common/app-link';
import { AuthBody } from '@/features/auth/components/auth-body';
import { AuthHeading } from '@/features/auth/components/auth-heading';
import { UnsubscribeForm } from '@/features/listings/components/unsubscribe-form';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/unsubscribe'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return {
    title: t('unsubscribe.title'),
    robots: { index: false, follow: false },
    // Địa chỉ có mã riêng của người nhận, không gửi sang trang khác.
    referrer: 'no-referrer',
  };
}

export default async function UnsubscribePage({
  params,
  searchParams,
}: PageProps<'/[locale]/unsubscribe'>) {
  // CSP của trang này cần nonce mới cho mỗi request, nên không được render tĩnh.
  await connection();
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const { token } = await searchParams;
  return (
    <>
      <AuthHeading title={t('unsubscribe.title')} />
      <AuthBody intro={t('unsubscribe.intro')}>
        <UnsubscribeForm token={typeof token === 'string' ? token : ''} />
        <p className="mt-6 text-small text-text-muted">
          <AppLink
            href={localePath(locale, routes.savedHomes)}
            className="inline-flex min-h-11 items-center font-medium text-text underline underline-offset-4"
          >
            {t('unsubscribe.manage')}
          </AppLink>
        </p>
      </AuthBody>
    </>
  );
}
