'use client';

import type { OAuthProvider } from '@homes/shared';
import { X } from 'lucide-react';
import dynamic from 'next/dynamic';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthPrompt } from '@/components/common/auth-prompt';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { readAccounts } from '../remembered-accounts';
import type { AuthDialogFormProps } from './auth-dialog-form';

type FormShape = Pick<AuthDialogFormProps, 'providers' | 'mode' | 'accounts'>;

/** Cao đúng bằng form sắp tới, để hộp ở giữa màn hình không nhảy. */
function FormSkeleton({ providers, mode, accounts }: FormShape) {
  const { t } = useTranslation();
  const isChoosing = accounts.length > 0;
  // Đăng nhập có thêm nút passkey.
  const ways = isChoosing ? accounts.length : providers.length + (mode === 'login' ? 1 : 0);
  return (
    <div role="status" aria-label={t('states.loading')} className="flex flex-col gap-3">
      {Array.from({ length: ways }, (_, row) => (
        <Skeleton key={row} className={isChoosing ? 'h-19.5 rounded-2xl' : 'h-13 rounded-full'} />
      ))}
      <Skeleton className={cn('h-13 rounded-full', ways > 0 && 'mt-10')} />
      <Skeleton className="h-13 rounded-full" />
      {isChoosing ? null : <Skeleton className="mx-auto mt-4 mb-3 h-5 w-1/2" />}
      {mode === 'signup' ? <Skeleton className="h-13" /> : null}
    </div>
  );
}

/** Mất mạng hoặc web vừa lên bản mới nên không tải được form: mở hẳn trang đăng nhập. */
function OpenPage(props: AuthDialogFormProps) {
  const href = useLocalePath()(routes[props.mode]);
  useEffect(() => window.location.assign(href), [href]);
  return <FormSkeleton {...props} />;
}

const loadForm = () => import('./auth-dialog-form');

/** Tải sẵn form khi con trỏ vừa tới nút đăng nhập, để bấm là có ngay. */
export const preloadAuthForm = () => void loadForm().catch(() => {});

/** Hộp có mặt ở mọi trang mà ít người mở, nên form, thư viện passkey và kiểm tra ô nhập tải riêng. */
const AuthDialogForm = dynamic<AuthDialogFormProps>(() =>
  loadForm().catch(() => ({ default: OpenPage })),
);

/**
 * Đăng nhập, đăng ký ngay trên trang đang xem. Không có ô mật khẩu: trang công khai có CSP lỏng hơn,
 * nên bước hai luôn tải hẳn trang `/login`, `/signup`.
 */
export function AuthDialog({ providers }: { providers: OAuthProvider[] }) {
  const { prompt, setPrompt } = useAuthPrompt();
  const content = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);

  // Bấm Back từ trang mật khẩu: trình duyệt trả lại nguyên trang cũ, với nút còn đang quay.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) setPrompt(null);
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, [setPrompt]);

  const focusFirst = () => {
    // Màn cảm ứng: không bật bàn phím che mất nửa hộp khi khách có thể chỉ cần nút Google.
    const canType = window.matchMedia('(pointer: fine)').matches;
    const input = canType ? content.current?.querySelector('input') : null;
    (input ?? content.current)?.focus();
  };

  return (
    <Dialog open={prompt !== null} onOpenChange={(isOpen) => !isOpen && setPrompt(null)}>
      <DialogContent
        hasClose={false}
        ref={content}
        className="max-w-md"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          opener.current = document.activeElement;
          focusFirst();
        }}
        // Hộp mở từ nhiều nơi nên Radix không biết trả con trỏ về nút nào.
        onCloseAutoFocus={() => {
          if (opener.current instanceof HTMLElement) opener.current.focus();
        }}
      >
        <AuthDialogBody
          providers={providers}
          // Form tới sau khi hộp đã nhận con trỏ. Khách đã tự chuyển sang nút khác thì để yên.
          onReady={() => {
            if (document.activeElement === content.current) focusFirst();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function AuthDialogBody({
  providers,
  onReady,
}: Pick<AuthDialogFormProps, 'providers' | 'onReady'>) {
  const { t } = useTranslation();
  const { prompt, setPrompt } = useAuthPrompt();
  // Giữ nội dung cũ trong lúc hộp đang đóng.
  const [shown, setShown] = useState(prompt);
  if (prompt && prompt !== shown) setShown(prompt);
  const mode = shown?.mode ?? 'login';
  // Hộp chỉ dựng khi mở, nên đọc thẳng được bộ nhớ của trình duyệt.
  const [accounts, setAccounts] = useState(readAccounts);
  const isChoosing = mode === 'login' && accounts.length > 0;
  const shape: FormShape = { providers, mode, accounts: isChoosing ? accounts : [] };

  return (
    <>
      <DialogTitle className="px-8 text-center font-display text-h1 font-light text-balance">
        {t(isChoosing ? 'login.welcomeBack' : `${mode}.title`)}
      </DialogTitle>
      <DialogDescription className="mt-3 mb-7 text-center text-text-muted text-pretty">
        {shown?.reason ?? t(isChoosing ? 'login.chooseAccount' : `${mode}.intro`)}
      </DialogDescription>
      <Suspense fallback={<FormSkeleton {...shape} />}>
        <AuthDialogForm
          {...shape}
          onModeChange={(next) => setPrompt({ ...shown, mode: next })}
          onAccountsChange={setAccounts}
          onReady={onReady}
          onDone={() => setPrompt(null)}
        />
      </Suspense>
      {/* Cuối cùng trong thứ tự Tab: vào hộp là gặp ngay cách đăng nhập. */}
      <DialogClose asChild>
        <Button variant="ghost" size="icon" className="absolute top-4 end-4">
          <X aria-hidden className="size-5" />
          <span className="sr-only">{t('login.close')}</span>
        </Button>
      </DialogClose>
    </>
  );
}
