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
import { useChangeStaffRole } from '../hooks';

/** Chỉ có hai vai trò giao được, nên nút nói luôn vai trò còn lại. */
export function ChangeStaffRole({ id, name, role }: Pick<StaffMember, 'id' | 'name' | 'role'>) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const change = useChangeStaffRole(id);
  const next = role === 'AGENT' ? 'BROKER_ADMIN' : 'AGENT';

  const onChange = () =>
    change.mutate(next, {
      onSuccess: () => {
        setIsOpen(false);
        toast.success(t(`staff.make.${next}.done`, { name }));
      },
    });

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="secondary" aria-label={t(`staff.make.${next}.for`, { name })}>
          {t(`staff.make.${next}.action`)}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>{t(`staff.make.${next}.title`, { name })}</AlertDialogTitle>
        <AlertDialogDescription>{t(`staff.make.${next}.hint`)}</AlertDialogDescription>
        <FieldError>{change.isError ? t('staff.changeError') : null}</FieldError>
        <div className="flex flex-wrap justify-end gap-2">
          <AlertDialogCancel asChild>
            <Button variant="secondary">{t('staff.cancel')}</Button>
          </AlertDialogCancel>
          <Button loading={change.isPending} onClick={onChange}>
            {t(`staff.make.${next}.action`)}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
