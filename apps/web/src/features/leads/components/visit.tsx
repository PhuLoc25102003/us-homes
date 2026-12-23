'use client';

import type { TourInvite } from '@homes/shared';
import { google, ics, type CalendarEvent } from 'calendar-link';
import { CalendarPlus, CircleCheck } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { FRAME } from '@/components/common/message-list';
import { PageHeading } from '@/components/common/page-heading';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { formatVisit } from '@/lib/format-day';
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useReplyVisit, useVisit } from '../hooks';

const VISIT_HOURS = 1;

/** Google cho máy có Gmail, file .ics cho lịch của iPhone, Outlook và các lịch khác. */
function AddToCalendar({ startsAt, listing, agentName }: TourInvite) {
  const { t } = useTranslation();
  const address = `${listing.addressLine}, ${listing.city}, ${listing.state} ${listing.postalCode}`;
  const event: CalendarEvent = {
    title: t('myVisit.eventName', { address: listing.addressLine }),
    description: agentName ? t('myVisit.with', { name: agentName }) : '',
    location: address,
    start: startsAt,
    duration: [VISIT_HOURS, 'hour'],
  };
  return (
    <div className="flex flex-wrap gap-2 max-sm:*:flex-auto">
      <Button asChild variant="secondary">
        <a href={ics(event)} download="visit.ics">
          <CalendarPlus aria-hidden className="size-5" />
          {t('myVisit.addFile')}
        </a>
      </Button>
      <Button asChild variant="secondary">
        <a href={google(event)} target="_blank" rel="noreferrer">
          <CalendarPlus aria-hidden className="size-5" />
          {t('myVisit.addGoogle')}
        </a>
      </Button>
    </div>
  );
}

function Answer({ token, visit }: { token: string; visit: TourInvite }) {
  const { t } = useTranslation();
  const id = useId();
  const reply = useReplyVisit(token);
  const [isAsking, setIsAsking] = useState(false);
  const [note, setNote] = useState(visit.replyNote);
  const failed = <FieldError>{reply.isError ? t('myVisit.failed') : null}</FieldError>;

  if (isAsking) {
    return (
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          reply.mutate({ reply: 'declined', note }, { onSuccess: () => setIsAsking(false) });
        }}
      >
        <Field>
          <FieldLabel htmlFor={id}>{t('myVisit.better')}</FieldLabel>
          <Textarea
            id={id}
            rows={3}
            maxLength={500}
            autoFocus
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>
        {failed}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={reply.isPending}>
            {t('myVisit.send')}
          </Button>
          <Button variant="secondary" onClick={() => setIsAsking(false)}>
            {t('myVisit.back')}
          </Button>
        </div>
      </form>
    );
  }
  const accept = (
    <Button
      size="lg"
      loading={reply.isPending}
      onClick={() => reply.mutate({ reply: 'accepted', note: '' })}
    >
      {t('myVisit.accept')}
    </Button>
  );
  const ask = (
    <Button
      variant={visit.reply === 'accepted' ? 'ghost' : 'secondary'}
      size={visit.reply === 'accepted' ? 'default' : 'lg'}
      onClick={() => setIsAsking(true)}
    >
      {t('myVisit.ask')}
    </Button>
  );
  return (
    <div className="flex flex-col gap-4">
      <div role="status">
        {visit.reply === 'waiting' ? null : (
          <p
            className={cn(
              'flex items-center gap-3 rounded-lg p-4 font-medium',
              visit.reply === 'accepted' ? 'bg-primary-soft text-primary' : 'bg-surface-muted',
            )}
          >
            <CircleCheck aria-hidden className="size-5 shrink-0" />
            {t(`myVisit.replied.${visit.reply}`)}
          </p>
        )}
      </div>
      {visit.reply === 'accepted' ? <AddToCalendar {...visit} /> : null}
      {failed}
      <div className="flex flex-wrap gap-2 max-sm:*:flex-auto">
        {visit.reply === 'accepted' ? null : accept}
        {ask}
      </div>
    </div>
  );
}

/** Khách mở từ link agent gửi: đồng ý giờ xem nhà hoặc xin giờ khác, không cần tài khoản. */
export function Visit({ token }: { token: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const toPath = useLocalePath();
  const visit = useVisit(token);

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
        <Answer token={token} visit={visit.data} />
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
