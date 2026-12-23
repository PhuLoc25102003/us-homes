'use client';

import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useAccountError } from '@/lib/use-account-error';
import { useLocalePath } from '@/lib/use-locale-path';
import { EmptyState, ErrorState } from './state-views';

/** Trạng thái lỗi của trang dưới `/account`: hết phiên, chưa bật xác thực hai lớp, không đủ quyền, hoặc lỗi tải lại được. */
export function AccountError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const reason = useAccountError(error);
  if (reason === 'signed-out') return <p role="status">{t('account.signIn')}</p>;
  if (reason === 'needs-mfa') {
    return (
      <EmptyState
        title={t('account.mfaTitle')}
        description={t('account.mfaHint')}
        action={
          <Button asChild>
            <AppLink href={toPath(routes.settings)}>{t('account.mfaAction')}</AppLink>
          </Button>
        }
      />
    );
  }
  if (reason === 'forbidden') {
    return (
      <ErrorState title={t('account.forbiddenTitle')} description={t('account.forbiddenHint')} />
    );
  }
  return <ErrorState title={t('errors.title')} description={t('errors.hint')} onRetry={onRetry} />;
}
