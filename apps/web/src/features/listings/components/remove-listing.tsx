'use client';

import type { ManagedListing } from '@homes/shared';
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
import { useRemoveListing } from '../hooks';

/** Hộp thoại chỉ đóng khi gỡ xong, để lỗi hiện ngay tại chỗ và bấm lại được. */
export function RemoveListing({ listing }: { listing: ManagedListing }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const remove = useRemoveListing(listing.id);
  const address = listing.addressLine;

  const onRemove = () =>
    remove.mutate(undefined, {
      onSuccess: () => {
        setIsOpen(false);
        toast.success(t('manage.removed', { address }));
      },
    });

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('manage.removeHome', { address })}
          className="text-text-muted hover:text-danger"
        >
          <Trash2 aria-hidden className="size-5" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>{t('manage.removeTitle', { address })}</AlertDialogTitle>
        <AlertDialogDescription>{t('manage.removeHint')}</AlertDialogDescription>
        <FieldError>{remove.isError ? t('manage.removeError') : null}</FieldError>
        <div className="flex flex-wrap justify-end gap-2 max-sm:*:flex-auto">
          <AlertDialogCancel asChild>
            <Button variant="secondary">{t('manage.keep')}</Button>
          </AlertDialogCancel>
          <Button variant="danger" loading={remove.isPending} onClick={onRemove}>
            {t('manage.remove')}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
