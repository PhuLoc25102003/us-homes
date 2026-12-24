'use client';

import type { ManagedPhoto } from '@homes/shared';
import { Trash2 } from 'lucide-react';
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
import { useRemovePhoto } from '../hooks';

/** Hộp thoại chỉ đóng khi xoá xong, để lỗi hiện ngay tại chỗ và bấm lại được. */
export function RemovePhoto({
  listingId,
  photo,
  number,
}: {
  listingId: string;
  photo: ManagedPhoto;
  /** Số thứ tự, tính từ 1. */
  number: number;
}) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const remove = useRemovePhoto(listingId, photo.id);

  const onRemove = () =>
    remove.mutate(undefined, {
      onSuccess: () => {
        toast.success(t('photoEditor.removed'));
      },
    });

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          aria-label={t('photoEditor.removePhoto', { number })}
          className="text-text-muted hover:text-danger"
        >
          <Trash2 aria-hidden className="size-5" />
          {t('photoEditor.remove')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>{t('photoEditor.removeTitle', { number })}</AlertDialogTitle>
        <AlertDialogDescription>{t('photoEditor.removeHint')}</AlertDialogDescription>
        <FieldError>{remove.isError ? t('photoEditor.removeError') : null}</FieldError>
        <div className="flex flex-wrap justify-end gap-2 max-sm:*:flex-auto">
          <AlertDialogCancel asChild>
            <Button variant="secondary">{t('photoEditor.keep')}</Button>
          </AlertDialogCancel>
          <Button variant="danger" loading={remove.isPending} onClick={onRemove}>
            {t('photoEditor.remove')}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
