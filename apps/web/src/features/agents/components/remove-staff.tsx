'use client';

import type { StaffMember } from '@homes/shared';
import { useId, useState } from 'react';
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
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { useRemoveStaff, useStaff } from '../hooks';

/** Nhà và khách không được bỏ trống người phụ trách, nên phải chọn người nhận. Mặc định là người đang gỡ. */
export function RemoveStaff({ id, name }: Pick<StaffMember, 'id' | 'name'>) {
  const { t } = useTranslation();
  const fieldId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const remove = useRemoveStaff(id);
  const others = (useStaff().data?.pages ?? [])
    .flatMap((page) => page.data)
    .filter((member) => member.id !== id && !member.isLocked);
  const heir = picked ?? (others.find((member) => member.isSelf) ?? others[0])?.id;

  const onRemove = () => {
    if (!heir) return;
    remove.mutate(heir, {
      onSuccess: () => {
        setIsOpen(false);
        toast.success(t('staff.removeDone', { name }));
      },
    });
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="secondary" aria-label={t('staff.removeFor', { name })}>
          {t('staff.remove')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>{t('staff.removeTitle', { name })}</AlertDialogTitle>
        <AlertDialogDescription>{t('staff.removeHint')}</AlertDialogDescription>
        <Field>
          <FieldLabel htmlFor={fieldId}>{t('staff.transferTo')}</FieldLabel>
          <Select
            id={fieldId}
            searchable
            value={heir}
            onValueChange={setPicked}
            options={others.map((member) => ({
              value: member.id,
              label: member.isSelf ? t('staff.you', { name: member.name }) : member.name,
            }))}
          />
        </Field>
        <FieldError>{remove.isError ? t('staff.changeError') : null}</FieldError>
        <div className="flex flex-wrap justify-end gap-2">
          <AlertDialogCancel asChild>
            <Button variant="secondary">{t('staff.cancel')}</Button>
          </AlertDialogCancel>
          <Button variant="danger" loading={remove.isPending} onClick={onRemove}>
            {t('staff.remove')}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
