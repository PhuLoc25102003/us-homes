'use client';

import { Copy, Share2 } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

interface Props {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  link: string;
  title: string;
  hint: string;
  label: string;
  /** Tên hiện ở bảng chia sẻ của máy. */
  shareTitle: string;
}

/** Hộp gửi một link riêng. Link chỉ hiện một lần: máy chủ không giữ bản gốc. */
export function LinkDialog({ isOpen, onOpenChange, link, title, hint, label, shareTitle }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success(t('linkDialog.copied'));
    } catch {
      toast.error(t('linkDialog.copyFailed'));
    }
  };
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle className="font-display text-h1 font-light">{title}</DialogTitle>
        <DialogDescription className="mt-2 text-text-muted">{hint}</DialogDescription>
        <Field className="mt-6">
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <Input id={id} readOnly value={link} onFocus={({ target }) => target.select()} />
        </Field>
        <div className="mt-5 flex flex-wrap gap-2 *:flex-1">
          <Button onClick={() => void copy()}>
            <Copy aria-hidden className="size-5" />
            {t('linkDialog.copy')}
          </Button>
          {/* Hộp chỉ dựng khi mở, nên đọc thẳng được trình duyệt. */}
          {isOpen && typeof navigator.share === 'function' ? (
            <Button
              variant="secondary"
              // Đóng bảng chia sẻ cũng ném lỗi, nên không báo gì.
              onClick={() =>
                void navigator.share({ url: link, title: shareTitle }).catch(() => undefined)
              }
            >
              <Share2 aria-hidden className="size-5" />
              {t('linkDialog.share')}
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
