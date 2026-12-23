'use client';

import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { takeHandoff } from '../email-handoff';

interface Draft {
  /** Email đang gõ dở. Chỉ nằm trong bộ nhớ: không lên URL, không lưu lại. */
  email: string;
  setEmail: (email: string) => void;
  /** Trang đang xem trước khi mở hộp đăng nhập. */
  returnTo: string | null;
  setReturnTo: (path: string) => void;
}

const DraftContext = createContext<Draft>({
  email: '',
  setEmail: () => {},
  returnTo: null,
  setReturnTo: () => {},
});

export const useEmailDraft = () => use(DraftContext);

/**
 * Trang mở thẳng ở bước hai (`isContinuing`) thì nhận email từ hộp đăng nhập. Không có, như khi tải
 * lại trang, thì `onEmail` nhận `null` và form quay về bước đầu.
 */
export function useHandedEmail(isContinuing: boolean, onEmail: (email: string | null) => void) {
  const draft = useEmailDraft();
  const isTaken = useRef(false);
  useEffect(() => {
    if (!isContinuing || isTaken.current) return;
    isTaken.current = true;
    const handoff = takeHandoff();
    if (handoff) {
      draft.setEmail(handoff.email);
      draft.setReturnTo(handoff.returnTo);
    }
    onEmail(handoff?.email ?? null);
  });
}

/** Nằm ở layout chung của đăng nhập và đăng ký, nên email đã gõ còn nguyên khi chuyển trang. */
export function AuthEntry({ children }: { children: ReactNode }) {
  const [email, setEmail] = useState('');
  const [returnTo, setReturnTo] = useState<string | null>(null);
  return <DraftContext value={{ email, setEmail, returnTo, setReturnTo }}>{children}</DraftContext>;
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
