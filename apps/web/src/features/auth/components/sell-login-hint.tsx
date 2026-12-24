'use client';

import { useTranslation } from 'react-i18next';
import { useAuthPrompt } from '@/components/common/auth-prompt';
import { useMe } from '../hooks';

/** Mời người bán đăng nhập trước khi gửi, để theo dõi và nhắn tin trên web. Không bắt buộc. */
export function SellLoginHint() {
  const { t } = useTranslation();
  const { setPrompt } = useAuthPrompt();
  // Trang nằm trong cache, chưa biết là ai: `undefined` thì chưa hiện gì.
  const { data: user } = useMe();
  if (user !== null) return null;
  return (
    <p className="text-small text-text-muted">
      {t('mySale.loginHint')}{' '}
      <button
        type="button"
        className="inline-flex min-h-11 cursor-pointer items-center font-medium text-text underline underline-offset-4"
        onClick={() => setPrompt({ mode: 'login', reason: t('mySale.loginReason') })}
      >
        {t('nav.login')}
      </button>
    </p>
  );
}
