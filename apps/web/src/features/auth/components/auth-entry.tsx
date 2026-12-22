'use client';

import { usePathname } from 'next/navigation';
import { createContext, use, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { AuthPanel } from './auth-panel';

interface Entry {
  /** Email đang gõ dở. Chỉ nằm trong bộ nhớ: không lên URL, không lưu lại. */
  email: string;
  setEmail: (email: string) => void;
  /** Báo sắp sang trang kia, để chữ và cảnh chạy ngay khi bấm, không đợi máy chủ. */
  goTo: (path: string) => void;
}

const EntryContext = createContext<Entry>({ email: '', setEmail: () => {}, goTo: () => {} });

export const useEmailDraft = () => use(EntryContext);

const MOVE = 'transition-[translate,scale] duration-700 ease-[cubic-bezier(0.65,0,0.35,1)]';

/**
 * Hai chữ rất lớn, cũng là nút chuyển giữa đăng nhập và đăng ký: chữ đang chọn phóng to, chữ kia thu
 * nhỏ. Màn hẹp thì xếp ngang như hai tab. Là hai link nên mỗi trang vẫn có URL riêng; nằm ở layout nên chỉ đổi cỡ, không dựng lại.
 */
export function AuthEntry({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const pathname = usePathname();
  const [email, setEmail] = useState('');
  const [target, setTarget] = useState(pathname);
  const [lastPathname, setLastPathname] = useState(pathname);
  // Tới nơi rồi, hoặc khách bấm Back: theo lại đúng URL.
  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    setTarget(pathname);
  }
  const isSignup = target === toPath(routes.signup);
  const words = [
    {
      href: toPath(routes.login),
      label: t('login.word'),
      isCurrent: !isSignup,
      at: 'left-0 origin-[0_80%] lg:origin-top-left',
    },
    {
      href: toPath(routes.signup),
      label: t('signup.word'),
      isCurrent: isSignup,
      at: cn(
        'right-0 origin-[100%_80%] lg:right-auto lg:left-0 lg:origin-top-left',
        isSignup ? 'lg:translate-y-[0.5em]' : 'lg:translate-y-[1.12em]',
      ),
    },
  ];
  return (
    <EntryContext value={{ email, setEmail, goTo: setTarget }}>
      <AuthPanel isNoon={isSignup}>
        <nav
          aria-label={t('login.switch')}
          className="relative h-[1em] lg:h-[1.55em] font-display text-mega font-light"
        >
          {words.map(({ href, label, isCurrent, at }) => (
            <AppLink
              key={href}
              href={href}
              // Chuyển qua lại không chất đầy lịch sử: Back đưa về trang trước khi đăng nhập.
              replace
              // Trang này dựng theo từng request, phải ghi rõ thì Next mới tải sẵn cả nội dung.
              prefetch
              onNavigate={() => setTarget(href)}
              aria-current={isCurrent ? 'page' : undefined}
              // Co giãn cả link, để vùng bấm khớp với chữ nhìn thấy và hai link không đè nhau.
              className={cn(
                // `before` nới vùng bấm của chữ nhỏ cho đủ 44 px.
                'absolute top-0 whitespace-nowrap before:absolute before:inset-x-0 before:-inset-y-1/4',
                MOVE,
                at,
                isCurrent ? 'scale-100' : 'z-10 scale-55 lg:scale-38',
              )}
            >
              {label}
            </AppLink>
          ))}
        </nav>
      </AuthPanel>
      {children}
    </EntryContext>
  );
}

/** Link sang trang kia ở cuối form. Chỉ có ở màn hẹp, nơi hai chữ lớn đã trôi khỏi màn hình. */
export function AuthSwitch({ to }: { to: 'login' | 'signup' }) {
  const { t } = useTranslation();
  const { goTo } = useEmailDraft();
  const href = useLocalePath()(routes[to]);
  return (
    <p className="mt-4 text-text-muted lg:hidden">
      {t(to === 'signup' ? 'login.noAccount' : 'signup.haveAccount')}{' '}
      <AppLink
        href={href}
        replace
        prefetch
        onNavigate={() => goTo(href)}
        className="inline-flex min-h-11 items-center font-medium text-text underline underline-offset-4"
      >
        {t(`${to}.word`)}
      </AppLink>
    </p>
  );
}
