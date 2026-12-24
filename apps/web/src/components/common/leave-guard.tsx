'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { guardLeaving } from '@/lib/leave-guard';

/**
 * Đặt trong form dài: còn chữ chưa lưu mà bấm link khác, đóng tab hay tải lại thì hỏi trước. Nút Back của
 * trình duyệt không chặn được, vì Next.js chuyển trang trước khi web kịp hỏi.
 */
export function LeaveGuard({ isDirty }: { isDirty: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => {
    if (!isDirty) return;
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    const release = guardLeaving(setHref);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      release();
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [isDirty]);
  return (
    <AlertDialog open={href !== null} onOpenChange={() => setHref(null)}>
      <AlertDialogContent>
        <AlertDialogTitle>{t('leave.title')}</AlertDialogTitle>
        <AlertDialogDescription>{t('leave.hint')}</AlertDialogDescription>
        <div className="flex flex-wrap justify-end gap-2 max-sm:*:flex-auto">
          <Button
            variant="secondary"
            onClick={() => {
              if (href) router.push(href);
              setHref(null);
            }}
          >
            {t('leave.go')}
          </Button>
          <AlertDialogCancel asChild>
            <Button>{t('leave.stay')}</Button>
          </AlertDialogCancel>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
