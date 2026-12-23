'use client';

import { SEARCH_GROUP_INVITE_DAYS } from '@homes/shared';
import { Copy, Share2, UserPlus } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useInviteToGroup } from '../hooks';

/** Nút tạo link mời và hộp để gửi link đó. Link chỉ hiện một lần: máy chủ không giữ bản gốc. */
export function GroupInvite({ isFirst }: { isFirst: boolean }) {
  const { t } = useTranslation();
  const id = useId();
  const toPath = useLocalePath();
  const invite = useInviteToGroup();
  const [link, setLink] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const make = () =>
    invite.mutate(undefined, {
      onSuccess: (token) => {
        const url = new URL(toPath(routes.searchTogether), window.location.origin);
        url.searchParams.set('token', token);
        setLink(url.toString());
        setIsOpen(true);
      },
      onError: () => toast.error(t('together.inviteFailed')),
    });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success(t('together.copied'));
    } catch {
      toast.error(t('together.copyFailed'));
    }
  };

  return (
    <>
      <Button variant={isFirst ? 'primary' : 'secondary'} loading={invite.isPending} onClick={make}>
        <UserPlus aria-hidden className="size-5" />
        {t(isFirst ? 'together.invite' : 'together.inviteMore')}
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent>
          <DialogTitle className="font-display text-h1 font-light">
            {t('together.linkTitle')}
          </DialogTitle>
          <DialogDescription className="mt-2 text-text-muted">
            {t('together.linkHint', { count: SEARCH_GROUP_INVITE_DAYS })}
          </DialogDescription>
          <Field className="mt-6">
            <FieldLabel htmlFor={id}>{t('together.linkLabel')}</FieldLabel>
            <Input id={id} readOnly value={link} onFocus={({ target }) => target.select()} />
          </Field>
          <div className="mt-5 flex flex-wrap gap-2 *:flex-1">
            <Button onClick={() => void copy()}>
              <Copy aria-hidden className="size-5" />
              {t('together.copy')}
            </Button>
            {/* Hộp chỉ dựng khi mở, nên đọc thẳng được trình duyệt. */}
            {isOpen && typeof navigator.share === 'function' ? (
              <Button
                variant="secondary"
                // Đóng bảng chia sẻ cũng ném lỗi, nên không báo gì.
                onClick={() =>
                  void navigator
                    .share({ url: link, title: t('together.title') })
                    .catch(() => undefined)
                }
              >
                <Share2 aria-hidden className="size-5" />
                {t('together.share')}
              </Button>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
