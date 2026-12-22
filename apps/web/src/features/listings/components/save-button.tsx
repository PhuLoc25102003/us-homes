'use client';

import type { ListingCard } from '@homes/shared';
import { Heart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useToggleSaved } from '../hooks';
import { toastWithLink } from './toast-with-link';

export function SaveButton({ listing, className }: { listing: ListingCard; className?: string }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const { isSaved, toggle, pending } = useToggleSaved(listing, ({ needsLogin }) => {
    if (!needsLogin) {
      toast.error(t('saved.updateFailed'));
      return;
    }
    toastWithLink(t('saved.loginRequired'), {
      href: toPath(routes.login),
      label: t('nav.login'),
    });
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
