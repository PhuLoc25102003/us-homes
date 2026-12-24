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
import { useRemovePasskey } from '../hooks';

/** Hộp thoại chỉ đóng khi xoá xong, để lỗi hiện ngay tại chỗ và bấm lại được. */
export function RemovePasskey({ id, name }: { id: string; name: string }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const remove = useRemovePasskey(id);

  const onRemove = () =>
    remove.mutate(undefined, {
      onSuccess: () => {
        setIsOpen(false);
        toast.success(t('passkeys.removed'));
      },
    });

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="secondary" aria-label={t('passkeys.removeNamed', { name })}>
          {t('passkeys.remove')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>{t('passkeys.removeTitle', { name })}</AlertDialogTitle>
        <AlertDialogDescription>{t('passkeys.removeHint')}</AlertDialogDescription>
        <FieldError>{remove.isError ? t('passkeys.removeFailed') : null}</FieldError>
        <div className="flex flex-wrap justify-end gap-2 max-sm:*:flex-auto">
          <AlertDialogCancel asChild>
            <Button variant="secondary">{t('passkeys.keep')}</Button>
          </AlertDialogCancel>
          <Button variant="danger" loading={remove.isPending} onClick={onRemove}>
            {t('passkeys.remove')}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
