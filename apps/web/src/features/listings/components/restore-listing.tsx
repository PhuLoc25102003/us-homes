'use client';

import type { ManagedListing } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useRestoreListing } from '../hooks';

/** Không hỏi lại: nhà về trạng thái ngừng bán nên chưa ai ngoài công ty thấy. */
export function RestoreListing({ listing }: { listing: ManagedListing }) {
  const { t } = useTranslation();
  const restore = useRestoreListing(listing.id);
  const address = listing.addressLine;
  return (
    <Button
      variant="secondary"
      aria-label={t('manage.restoreHome', { address })}
      loading={restore.isPending}
      onClick={() =>
        restore.mutate(undefined, {
          onSuccess: () => toast.success(t('manage.restored', { address })),
          onError: () => toast.error(t('manage.restoreError')),
        })
      }
    >
      {t('manage.restore')}
    </Button>
  );
}
