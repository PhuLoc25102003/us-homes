'use client';

import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';

const LINK = 'inline-flex min-h-11 items-center text-text underline underline-offset-4';

/** Tạo tài khoản bằng cách nào cũng là đồng ý điều khoản, nên hiện ở cả hai bước đăng ký. */
export function LegalNote() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  return (
    <div className="text-center text-small text-text-muted">
      <p>{t('signup.legal')}</p>
      <p className="flex flex-wrap justify-center gap-x-5">
        <AppLink href={toPath(routes.terms)} className={LINK}>
          {t('legal.terms')}
        </AppLink>
        <AppLink href={toPath(routes.privacy)} className={LINK}>
          {t('legal.privacy')}
        </AppLink>
      </p>
    </div>
  );
}
