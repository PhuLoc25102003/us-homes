'use client';

import { useTranslation } from 'react-i18next';
import { useAuthPrompt } from '@/components/common/auth-prompt';
import { useMe } from '@/lib/use-me';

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
        // Vùng bấm cao 44 px mà không đẩy dãn dòng chữ.
        className="relative cursor-pointer font-medium text-text underline underline-offset-4 after:absolute after:inset-x-0 after:-inset-y-3"
        onClick={() => setPrompt({ mode: 'login', reason: t('mySale.loginReason') })}
      >
        {t('nav.login')}
      </button>
    </p>
  );
}
