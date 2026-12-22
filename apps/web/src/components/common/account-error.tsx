'use client';

import { useTranslation } from 'react-i18next';
import { useAccountError } from '@/lib/use-account-error';
import { ErrorState } from './state-views';

/** Trạng thái lỗi của trang dưới `/account`: hết phiên, không đủ quyền, hoặc lỗi tải lại được. */
export function AccountError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const { t } = useTranslation();
  const reason = useAccountError(error);
  if (reason === 'signed-out') return <p role="status">{t('account.signIn')}</p>;
  if (reason === 'forbidden') {
    return (
      <ErrorState title={t('account.forbiddenTitle')} description={t('account.forbiddenHint')} />
    );
  }
  return <ErrorState title={t('errors.title')} description={t('errors.hint')} onRetry={onRetry} />;
}
