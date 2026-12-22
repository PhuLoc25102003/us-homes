'use client';

import { createContext, use, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';

interface Draft {
  /** Email đang gõ dở. Chỉ nằm trong bộ nhớ: không lên URL, không lưu lại. */
  email: string;
  setEmail: (email: string) => void;
}

const DraftContext = createContext<Draft>({ email: '', setEmail: () => {} });

export const useEmailDraft = () => use(DraftContext);

/** Nằm ở layout chung của đăng nhập và đăng ký, nên email đã gõ còn nguyên khi chuyển trang. */
export function AuthEntry({ children }: { children: ReactNode }) {
  const [email, setEmail] = useState('');
  return <DraftContext value={{ email, setEmail }}>{children}</DraftContext>;
}

/** Link sang trang kia, ngay dưới nút chính nên luôn trong màn hình đầu. */
export function AuthSwitch({ to }: { to: 'login' | 'signup' }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  return (
    <p className="text-center text-text-muted">
      {t(to === 'signup' ? 'login.noAccount' : 'signup.haveAccount')}{' '}
      <AppLink
        href={toPath(routes[to])}
        // Chuyển qua lại không chất đầy lịch sử: Back đưa về trang trước khi đăng nhập.
        replace
        // Trang này dựng theo từng request, phải ghi rõ thì Next mới tải sẵn cả nội dung.
        prefetch
        className="inline-flex min-h-11 items-center font-medium text-text underline underline-offset-4"
      >
        {t(`${to}.title`)}
      </AppLink>
    </p>
  );
}
