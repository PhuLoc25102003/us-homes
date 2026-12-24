'use client';

import type { StaffMember } from '@homes/shared';
import { useRef, useState } from 'react';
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
import { useResetStaffMfa } from '../hooks';
import type { MenuDialogProps } from './staff-menu';

/** Hộp thoại chỉ đóng khi gỡ xong, để lỗi hiện ngay tại chỗ và bấm lại được. */
export function ResetStaffMfa({
  id,
  name,
  isOpen,
  onOpenChange,
  onClosed,
}: Pick<StaffMember, 'id' | 'name'> & MenuDialogProps) {
  const { t } = useTranslation();
  const reset = useResetStaffMfa(id);

  const onReset = () =>
    reset.mutate(undefined, {
      onSuccess: () => {
        onOpenChange(false);
        toast.success(t('staff.resetDone', { name }));
      },
    });

  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent onCloseAutoFocus={onClosed}>
        <AlertDialogTitle>{t('staff.resetTitle', { name })}</AlertDialogTitle>
        <AlertDialogDescription>{t('staff.resetHint')}</AlertDialogDescription>
        <FieldError>{reset.isError ? t('staff.resetError') : null}</FieldError>
        <div className="flex flex-wrap justify-end gap-2 max-sm:*:flex-auto">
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

/** Nút đứng riêng, ở trang của một tài khoản. */
export function ResetMfaButton(member: Pick<StaffMember, 'id' | 'name'>) {
  const { t } = useTranslation();
  const trigger = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button
        ref={trigger}
        variant="secondary"
        aria-label={t('staff.resetFor', { name: member.name })}
        onClick={() => setIsOpen(true)}
      >
        {t('staff.reset')}
      </Button>
      <ResetStaffMfa
        {...member}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        onClosed={() => trigger.current?.focus()}
      />
    </>
  );
}
