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
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { useLeaveGroup } from '../hooks';

/** Rời nhóm tìm nhà chung, hỏi lại một lần. */
export function GroupLeave() {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const leave = useLeaveGroup();
  return (
    <>
      <Button variant="ghost" onClick={() => setIsOpen(true)}>
        {t('together.leave')}
      </Button>
      <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
        <AlertDialogContent>
          <AlertDialogTitle>{t('together.leaveTitle')}</AlertDialogTitle>
          <AlertDialogDescription>{t('together.leaveHint')}</AlertDialogDescription>
          <FieldError>{leave.isError ? t('together.leaveFailed') : null}</FieldError>
          <div className="flex flex-wrap justify-end gap-2 max-sm:*:flex-auto">
            <AlertDialogCancel asChild>
              <Button variant="secondary">{t('together.leaveCancel')}</Button>
            </AlertDialogCancel>
            <Button
              variant="danger"
              loading={leave.isPending}
              onClick={() =>
                leave.mutate(undefined, { onSuccess: () => toast.success(t('together.left')) })
              }
            >
              {t('together.leaveConfirm')}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
