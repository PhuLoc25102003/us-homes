'use client';

import { useTranslation } from 'react-i18next';
import { Copy, ExternalLink, Printer } from 'lucide-react';
import { AccountError } from '@/components/common/account-error';
import { LoadingState } from '@/components/common/state-views';
import { ActionRow } from '@/components/common/action-row';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { Skeleton } from '@/components/ui/skeleton';
import { useManagedListing } from '../hooks';
import { ListingAgent } from './listing-agent';
import { ListingForm } from './listing-form';
import { OpenHouseEditor } from './open-house-editor';
import { PhotoEditor } from './photo-editor';
import { ReportLink } from './report-link';

const JUMP_LINK = 'inline-flex min-h-11 items-center font-medium underline underline-offset-4';

export function EditListing({ id, canAssign }: { id: string; canAssign: boolean }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const home = useManagedListing(id);
  if (home.isPending) {
    return (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-24" />
        <Skeleton className="h-48" />
      </LoadingState>
    );
  }
  // Tải lại lỗi mà đã có dữ liệu thì giữ form, để không mất chữ đang gõ.
  if (!home.data) return <AccountError error={home.error} onRetry={() => void home.refetch()} />;
  return (
    // Màn hình rộng: ảnh đứng cạnh form, nên không cần link nhảy xuống.
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="flex items-center gap-x-6 xl:hidden">
        <a href="#open-houses" className={JUMP_LINK}>
          {t('openHouse.goTo')}
        </a>
        <a href="#photos" className={JUMP_LINK}>
          {t('photoEditor.goTo')}
        </a>
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <ActionRow>
          <Button asChild variant="secondary">
            <AppLink href={toPath(routes.listing(home.data))}>
              <ExternalLink aria-hidden className="size-5" />
              {t('manage.viewLive')}
            </AppLink>
          </Button>
          <Button asChild variant="secondary">
            <AppLink href={toPath(routes.copyHome(id))}>
              <Copy aria-hidden className="size-5" />
              {t('draft.copy')}
            </AppLink>
          </Button>
          <Button asChild variant="secondary">
            <AppLink href={toPath(routes.flyer(id))}>
              <Printer aria-hidden className="size-5" />
              {t('flyer.open')}
            </AppLink>
          </Button>
        </ActionRow>
        {canAssign ? <ListingAgent {...home.data} /> : null}
        <ListingForm home={home.data} />
        <OpenHouseEditor listingId={id} state={home.data.state} />
        <ReportLink listingId={id} />
      </div>
      <PhotoEditor listingId={id} />
    </div>
  );
}
