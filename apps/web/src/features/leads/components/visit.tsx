'use client';

import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { FRAME } from '@/components/common/frame';
import { PageHeading } from '@/components/common/page-heading';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatVisit } from '@/lib/format-day';
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useReplyVisit, useVisit } from '../hooks';
import { VisitAnswer } from './visit-answer';

/** Khách mở từ link agent gửi: đồng ý giờ xem nhà hoặc xin giờ khác, không cần tài khoản. */
export function Visit({ token }: { token: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const toPath = useLocalePath();
  const visit = useVisit(token);
  const reply = useReplyVisit(token);

  let content;
  if (visit.isPending) {
    content = (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-72" />
      </LoadingState>
    );
  } else if (visit.isLinkInvalid) {
    content = (
      <EmptyState
        title={t('myVisit.invalidTitle')}
        description={t('myVisit.invalidHint')}
        action={
          <Button asChild variant="secondary">
            <AppLink href={toPath(routes.agents)}>{t('report.findAgent')}</AppLink>
          </Button>
        }
      />
    );
  } else if (!visit.data) {
    content = (
      <ErrorState
        title={t('errors.title')}
        description={t('errors.hint')}
        onRetry={() => void visit.refetch()}
      />
    );
  } else {
    const { listing, agentName } = visit.data;
    content = (
      <section className={cn(FRAME, 'flex max-w-2xl flex-col gap-6 p-5 sm:p-8')}>
        <div>
          <h2 className="text-h1 font-medium text-balance">{formatVisit(visit.data, locale)}</h2>
          <p className="mt-3">
            <AppLink
              href={toPath(routes.listing(listing))}
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              {listing.addressLine}, {listing.city}, {listing.state} {listing.postalCode}
            </AppLink>
          </p>
          {agentName ? (
            <p className="text-text-muted">{t('myVisit.with', { name: agentName })}</p>
          ) : null}
        </div>
        <VisitAnswer reply={reply} visit={visit.data} />
      </section>
    );
  }
  return (
    <>
      <PageHeading title={t('myVisit.title')} />
      {content}
    </>
  );
}
