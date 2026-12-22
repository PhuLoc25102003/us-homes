'use client';

import type { ListingCard } from '@homes/shared';
import { Heart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useAuthPrompt } from '@/components/common/auth-prompt';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useToggleSaved } from '../hooks';

/** Đủ lâu để đọc và bấm hoàn tác. */
const UNDO_MS = 10_000;

export function SaveButton({ listing, className }: { listing: ListingCard; className?: string }) {
  const { t } = useTranslation();
  const { setPrompt } = useAuthPrompt();
  const { isSaved, toggle, pending } = useToggleSaved(listing, {
    onFailed: ({ needsLogin }) => {
      if (!needsLogin) {
        toast.error(t('saved.updateFailed'));
        return;
      }
      setPrompt({ mode: 'login', reason: t('saved.loginRequired') });
    },
    onNoteLost: (restore) =>
      toast(t('saved.removedWithNote'), {
        duration: UNDO_MS,
        action: { label: t('saved.undo'), onClick: restore },
      }),
  });
  return (
    <Button
      variant="secondary"
      size="icon"
      aria-pressed={isSaved}
      aria-label={isSaved ? t('listing.unsave') : t('listing.save')}
      disabled={pending}
      onClick={toggle}
      className={cn('rounded-full', className)}
    >
      <Heart aria-hidden className={cn('size-5', isSaved && 'pop fill-danger text-danger')} />
    </Button>
  );
}
