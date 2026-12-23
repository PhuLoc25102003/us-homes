'use client';

import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AccountError } from '@/components/common/account-error';
import { LinkDialog } from '@/components/common/link-dialog';
import { LocalTime } from '@/components/common/local-time';
import { FRAME } from '@/components/common/message-list';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, tokenUrl } from '@/lib/utils';
import { useReportLink, useShareReport, useStopReport } from '../hooks';

/** Agent gửi chủ nhà một link riêng để tự xem căn nhà đang được quan tâm ra sao. */
export function ReportLink({ listingId }: { listingId: string }) {
  const { t } = useTranslation();
  const id = useId();
  const toPath = useLocalePath();
  const current = useReportLink(listingId);
  const share = useShareReport(listingId);
  const stop = useStopReport(listingId);
  const [link, setLink] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const make = () =>
    share.mutate(undefined, {
      onSuccess: (token) => {
        setLink(tokenUrl(toPath(routes.homeReport), token));
        setIsOpen(true);
      },
      onError: () => toast.error(t('report.makeFailed')),
    });

  let status;
  if (current.isPending) {
    status = (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-11" />
      </LoadingState>
    );
  } else if (current.data === undefined) {
    status = <AccountError error={current.error} onRetry={() => void current.refetch()} />;
  } else {
    status = (
      <>
        {current.data ? (
          <p>
            {t('report.working')} <LocalTime value={current.data.createdAt} dateOnly />.{' '}
            {t('report.replaces')}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" loading={share.isPending} onClick={make}>
            {t(current.data ? 'report.makeNew' : 'report.make')}
          </Button>
          {current.data ? (
            <Button
              variant="ghost"
              loading={stop.isPending}
              onClick={() =>
                stop.mutate(undefined, {
                  onSuccess: () => toast.success(t('report.stopped')),
                  onError: () => toast.error(t('report.stopFailed')),
                })
              }
            >
              {t('report.stop')}
            </Button>
          ) : null}
        </div>
      </>
    );
  }
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn(FRAME, 'flex flex-col gap-4 p-4 sm:p-6')}
    >
      <h2 id={`${id}-title`} className="text-h3 font-semibold">
        {t('report.panelTitle')}
      </h2>
      <p className="max-w-[65ch] text-text-muted">{t('report.panelHint')}</p>
      {status}
      <LinkDialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        link={link}
        title={t('report.linkTitle')}
        hint={t('report.linkHint')}
        label={t('report.linkLabel')}
        shareTitle={t('report.title')}
      />
    </section>
  );
}
