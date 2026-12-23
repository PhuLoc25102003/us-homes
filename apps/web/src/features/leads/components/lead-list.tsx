'use client';

import type { Lead } from '@homes/shared';
import { CalendarDays, Mail, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { AssignAgent } from '@/components/common/assign-agent';
import { FollowUp } from '@/components/common/follow-up';
import { LocalTime } from '@/components/common/local-time';
import { MessageItem, MessageList } from '@/components/common/message-list';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { formatUsPhone } from '@/lib/utils';
import { useAssignLead, useLeadFollowUp, useLeads } from '../hooks';
import type { InboxFilter } from '../queries';

/** Ngày hẹn không có giờ, nên phải đọc theo UTC để không bị lùi một ngày. */
const formatDay = (day: string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(day));

function LeadFollowUp({ id, name, status, note }: Pick<Lead, 'id' | 'name' | 'status' | 'note'>) {
  return <FollowUp about={name} status={status} note={note} followUp={useLeadFollowUp(id)} />;
}

function LeadAgent({ id, name, agent }: Pick<Lead, 'id' | 'name' | 'agent'>) {
  return <AssignAgent about={name} agent={agent} assign={useAssignLead(id)} />;
}

/** `canAssign`: quản lý thấy khách của cả công ty và chuyển được cho người khác. */
export function LeadList({ filter, canAssign }: { filter: InboxFilter; canAssign: boolean }) {
  const isFiltered = Boolean(filter.status || filter.agentId);
  const { t, i18n } = useTranslation();
  const toPath = useLocalePath();
  return (
    <MessageList
      query={useLeads(filter)}
      emptyTitle={t(isFiltered ? 'inbox.emptyStatusTitle' : 'inbox.buyersEmptyTitle')}
      emptyHint={t(isFiltered ? 'inbox.emptyStatusHint' : 'inbox.buyersEmptyHint')}
    >
      {({
        id,
        name,
        email,
        phone,
        message,
        tourDate,
        tourPart,
        createdAt,
        listing,
        agent,
        ...rest
      }) => {
        const address = `${listing.addressLine}, ${listing.city}, ${listing.state}`;
        return (
          <MessageItem key={id}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h2 className="text-h3 font-semibold break-words">{name}</h2>
              <LocalTime value={createdAt} className="text-small text-text-muted" />
            </div>
            {listing.isRemoved ? (
              <p className="text-small text-text-muted">{t('inbox.removedHome', { address })}</p>
            ) : (
              <AppLink
                href={toPath(routes.listing(listing))}
                className="inline-flex min-h-11 items-center self-start text-small underline"
              >
                {address}
              </AppLink>
            )}
            {tourDate && tourPart ? (
              <p className="flex items-center gap-2 font-medium">
                <CalendarDays aria-hidden className="size-5 shrink-0 text-primary" />
                {t('inbox.tour', {
                  day: formatDay(tourDate, i18n.language),
                  part: t(`tour.parts.${tourPart}`).toLowerCase(),
                })}
              </p>
            ) : null}
            {message ? (
              <p className="max-w-[65ch] break-words whitespace-pre-line">{message}</p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="secondary" className="max-w-full">
                <a href={`mailto:${email}`}>
                  <Mail aria-hidden className="size-5 shrink-0" />
                  <span className="truncate">{email}</span>
                </a>
              </Button>
              {phone ? (
                <Button asChild variant="secondary">
                  <a href={`tel:${phone}`}>
                    <Phone aria-hidden className="size-5" />
                    {formatUsPhone(phone)}
                  </a>
                </Button>
              ) : null}
            </div>
            {canAssign ? <LeadAgent id={id} name={name} agent={agent} /> : null}
            <LeadFollowUp id={id} name={name} {...rest} />
          </MessageItem>
        );
      }}
    </MessageList>
  );
}
