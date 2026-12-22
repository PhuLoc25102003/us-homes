'use client';

import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { LoadingState } from '@/components/common/state-views';
import { Skeleton } from '@/components/ui/skeleton';
import { useManagedListing } from '../hooks';
import { ListingForm } from './listing-form';
import { PhotoEditor } from './photo-editor';

export function EditListing({ id }: { id: string }) {
  const { t } = useTranslation();
  const home = useManagedListing(id);
  if (home.isPending) {
    return (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-24 max-w-3xl" />
        <Skeleton className="h-48 max-w-3xl" />
      </LoadingState>
    );
  }
  // Tải lại lỗi mà đã có dữ liệu thì giữ form, để không mất chữ đang gõ.
  if (!home.data) return <AccountError error={home.error} onRetry={() => void home.refetch()} />;
  return (
    <div className="flex flex-col gap-12">
      <a
        href="#photos"
        className="inline-flex min-h-11 items-center self-start font-medium underline underline-offset-4"
      >
        {t('photoEditor.goTo')}
      </a>
      <ListingForm home={home.data} />
      <PhotoEditor listingId={id} />
    </div>
  );
}
