'use client';

import type { StaffMember } from '@homes/shared';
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
import { useResetStaffMfa } from '../hooks';

/** Hộp thoại chỉ đóng khi gỡ xong, để lỗi hiện ngay tại chỗ và bấm lại được. */
export function ResetStaffMfa({ id, name }: Pick<StaffMember, 'id' | 'name'>) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const reset = useResetStaffMfa(id);

  const onReset = () =>
    reset.mutate(undefined, {
      onSuccess: () => {
        setIsOpen(false);
        toast.success(t('staff.resetDone', { name }));
      },
    });

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="secondary" aria-label={t('staff.resetFor', { name })}>
          {t('staff.reset')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>{t('staff.resetTitle', { name })}</AlertDialogTitle>
        <AlertDialogDescription>{t('staff.resetHint')}</AlertDialogDescription>
        <FieldError>{reset.isError ? t('staff.resetError') : null}</FieldError>
        <div className="flex flex-wrap justify-end gap-2">
          <AlertDialogCancel asChild>
            <Button variant="secondary">{t('staff.keep')}</Button>
          </AlertDialogCancel>
          <Button variant="danger" loading={reset.isPending} onClick={onReset}>
            {t('staff.resetConfirm')}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
