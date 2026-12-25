'use client';

import { loginSchema, type OAuthProvider } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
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
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { leaveHandoff, SECOND_STEP } from '../email-handoff';
import { oauthStartUrl } from '../queries';
import { forgetAccount, noteMethod, readAccounts } from '../remembered-accounts';
import { AccountChooser } from './account-chooser';
import { AuthMethods } from './auth-methods';
import { EmailField } from './email-field';
import { LegalNote } from './legal-note';

const emailSchema = loginSchema.pick({ email: true });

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

  return (
    <Dialog open={prompt !== null} onOpenChange={(isOpen) => !isOpen && setPrompt(null)}>
      <DialogContent
        hasClose={false}
        ref={content}
        className="max-w-md"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          opener.current = document.activeElement;
          // Màn cảm ứng: không bật bàn phím che mất nửa hộp khi khách có thể chỉ cần nút Google.
          const canType = window.matchMedia('(pointer: fine)').matches;
          const input = canType ? content.current?.querySelector('input') : null;
          (input ?? content.current)?.focus();
        }}
        // Hộp mở từ nhiều nơi nên Radix không biết trả con trỏ về nút nào.
        onCloseAutoFocus={() => {
          if (opener.current instanceof HTMLElement) opener.current.focus();
        }}
      >
        <AuthDialogBody providers={providers} />
      </DialogContent>
    </Dialog>
  );
}

function AuthDialogBody({ providers }: { providers: OAuthProvider[] }) {
  const { t } = useTranslation();
  const id = useId();
  const locale = useLocale();
  const toPath = useLocalePath();
  const { prompt, setPrompt } = useAuthPrompt();
  // Giữ nội dung cũ trong lúc hộp đang đóng.
  const [shown, setShown] = useState(prompt);
  if (prompt && prompt !== shown) setShown(prompt);
  const mode = shown?.mode ?? 'login';
  const other = mode === 'login' ? 'signup' : 'login';
  // Hộp chỉ dựng khi mở, nên đọc thẳng được bộ nhớ của trình duyệt.
  const [accounts, setAccounts] = useState(readAccounts);
  const isChoosing = mode === 'login' && accounts.length > 0;
  const form = useForm({ resolver: zodResolver(emailSchema), defaultValues: { email: '' } });
  const { errors, isSubmitSuccessful } = form.formState;

  const goToPassword = (email: string) => {
    leaveHandoff({ email, returnTo: window.location.pathname + window.location.search });
    // Tải hẳn trang mới để nhận CSP có nonce; `router.push` giữ CSP của trang đang đứng.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`${toPath(routes[mode])}?${SECOND_STEP}`);
  };

  return (
    <>
      <DialogTitle className="px-8 text-center font-display text-h1 font-light text-balance">
        {t(isChoosing ? 'login.welcomeBack' : `${mode}.title`)}
      </DialogTitle>
      <DialogDescription className="mt-3 mb-7 text-center text-text-muted text-pretty">
        {shown?.reason ?? t(isChoosing ? 'login.chooseAccount' : `${mode}.intro`)}
      </DialogDescription>
      {isChoosing ? (
        <AccountChooser
          accounts={accounts}
          onPick={({ email, method }) => {
            // Hãng đã bị tắt thì vẫn còn đường mật khẩu, kèm link quên mật khẩu.
            if (method === 'email' || !providers.includes(method)) {
              goToPassword(email);
              return;
            }
            noteMethod(method);
            window.location.assign(oauthStartUrl(method, locale));
          }}
          onForget={(email) => setAccounts(forgetAccount(email))}
          onOther={() => setAccounts([])}
          onCreate={() => setPrompt({ ...shown, mode: 'signup' })}
        />
      ) : (
        <>
          <AuthMethods
            providers={providers}
            passkey={mode === 'login' ? { onDone: () => setPrompt(null) } : undefined}
          />
          <form
            onSubmit={form.handleSubmit(({ email }) => goToPassword(email))}
            noValidate
            className="flex flex-col gap-3"
          >
            <EmailField
              id={`${id}-email`}
              invalid={Boolean(errors.email)}
              {...form.register('email')}
            />
            <Button type="submit" size="lg" loading={isSubmitSuccessful}>
              {t('login.continue')}
            </Button>
          </form>
          <p className="mt-4 text-center text-text-muted">
            {t(mode === 'login' ? 'login.noAccount' : 'signup.haveAccount')}{' '}
            <button
              type="button"
              onClick={() => setPrompt({ ...shown, mode: other })}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-sm font-medium text-text underline underline-offset-4"
            >
              {t(`${other}.title`)}
            </button>
          </p>
          {mode === 'signup' ? <LegalNote /> : null}
        </>
      )}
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
