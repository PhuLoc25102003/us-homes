'use client';

import type { AnswerTourInput, TourInvite } from '@homes/shared';
import type { UseMutationResult } from '@tanstack/react-query';
import { google, ics, type CalendarEvent } from 'calendar-link';
import { CalendarPlus, CircleCheck } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

const VISIT_HOURS = 1;

type VisitInfo = Pick<TourInvite, 'startsAt' | 'reply' | 'replyNote' | 'listing' | 'agentName'>;

/** Google cho máy có Gmail, file .ics cho lịch của iPhone, Outlook và các lịch khác. */
function AddToCalendar({ startsAt, listing, agentName }: VisitInfo) {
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

interface Props {
  visit: VisitInfo;
  reply: UseMutationResult<unknown, Error, AnswerTourInput>;
  /** Trong danh sách tin nhắn: nút cỡ thường, và câu đã trả lời đã nằm cạnh giờ hẹn. */
  inList?: boolean;
}

/** Đồng ý giờ xem nhà, hoặc xin giờ khác. */
export function VisitAnswer({ visit, reply, inList = false }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const { startsAt } = visit;
  const [isAsking, setIsAsking] = useState(false);
  const [note, setNote] = useState(visit.replyNote);
  const failed = <FieldError>{reply.isError ? t('myVisit.failed') : null}</FieldError>;

  if (isAsking) {
    return (
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          reply.mutate(
            { reply: 'declined', note, startsAt },
            { onSuccess: () => setIsAsking(false) },
          );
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
      size={inList ? 'default' : 'lg'}
      loading={reply.isPending}
      onClick={() => reply.mutate({ reply: 'accepted', note: '', startsAt })}
    >
      {t('myVisit.accept')}
    </Button>
  );
  const ask = (
    <Button
      variant={visit.reply === 'accepted' ? 'ghost' : 'secondary'}
      size={inList || visit.reply === 'accepted' ? 'default' : 'lg'}
      onClick={() => setIsAsking(true)}
    >
      {t('myVisit.ask')}
    </Button>
  );
  return (
    <div className="flex flex-col gap-4">
      <div role="status">
        {inList || visit.reply === 'waiting' ? null : (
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
