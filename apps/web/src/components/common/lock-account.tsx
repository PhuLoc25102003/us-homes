'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';

interface Props {
  name: string;
  isLocked: boolean;
  setLocked: {
    isPending: boolean;
    isError: boolean;
    mutate: (isLocked: boolean, options: { onSuccess: () => void }) => void;
  };
}

/** Khoá hoặc mở khoá một tài khoản, tuỳ trạng thái hiện tại. */
export function LockAccount({ name, isLocked, setLocked }: Props) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const action = isLocked ? 'unlock' : 'lock';
  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="secondary">{t(`users.${action}.action`)}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>{t(`users.${action}.title`, { name })}</AlertDialogTitle>
        <AlertDialogDescription>{t(`users.${action}.hint`)}</AlertDialogDescription>
        <FieldError>{setLocked.isError ? t('staff.changeError') : null}</FieldError>
        <div className="flex flex-wrap justify-end gap-2 max-sm:*:flex-auto">
          <AlertDialogCancel asChild>
            <Button variant="secondary">{t('staff.cancel')}</Button>
          </AlertDialogCancel>
          <Button
            variant={isLocked ? 'primary' : 'danger'}
            loading={setLocked.isPending}
            onClick={() =>
              setLocked.mutate(!isLocked, {
                onSuccess: () => {
                  setIsOpen(false);
                  toast.success(t(`users.${action}.done`, { name }));
                },
              })
            }
          >
            {t(`users.${action}.action`)}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
