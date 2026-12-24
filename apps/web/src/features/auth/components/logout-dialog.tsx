'use client';

import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useLogout } from '../hooks';

interface Props {
  email: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** Hộp mở từ menu đã đóng lại, nên nơi gọi tự trả con trỏ về đúng nút. */
  onClosed: () => void;
}

export function LogoutDialog({ email, isOpen, onOpenChange, onClosed }: Props) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const pathname = usePathname();
  const logout = useLogout();

  const onLogout = () =>
    logout.mutate(undefined, {
      onSuccess: () => {
        // Tải lại hẳn trang, để dữ liệu khách không còn trên màn hình hay trong bộ nhớ.
        if (pathname.startsWith(toPath(routes.account))) {
          window.location.assign(toPath(routes.home));
        } else onOpenChange(false);
      },
    });

  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent
        className="max-w-md rounded-2xl px-6 py-8 text-center sm:px-10"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onClosed();
        }}
      >
        <AlertDialogTitle className="font-display text-h1 font-light text-balance">
          {t('logout.title')}
        </AlertDialogTitle>
        <AlertDialogDescription className="text-pretty wrap-anywhere">
          {t('logout.hint', { email })}
        </AlertDialogDescription>
        <FieldError>{logout.isError ? t('logout.failed') : null}</FieldError>
        <div className="mt-2 flex flex-col gap-3">
          <Button size="lg" loading={logout.isPending || logout.isSuccess} onClick={onLogout}>
            {t('nav.logout')}
          </Button>
          <AlertDialogCancel asChild>
            <Button variant="secondary" size="lg">
              {t('logout.cancel')}
            </Button>
          </AlertDialogCancel>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
