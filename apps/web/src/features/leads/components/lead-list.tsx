'use client';

import { LEAD_EXPORT_LIMIT, type Lead } from '@homes/shared';
import { Download, Mail, Phone } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AssignAgent } from '@/components/common/assign-agent';
import { FollowUp } from '@/components/common/follow-up';
import { ListToolbar } from '@/components/common/list-toolbar';
import { LocalTime } from '@/components/common/local-time';
import { MessageItem, MessageList } from '@/components/common/message-list';
import { Button } from '@/components/ui/button';
import { formatNumber, formatUsPhone } from '@/lib/utils';
import { useAssignLead, useDownloadLeads, useLeadFollowUp, useLeads, useTours } from '../hooks';
import type { InboxFilter } from '../queries';
import { AddClient } from './add-client';
import { MessageHome, MessageTour } from './message-parts';
import { ReplyDraft } from './reply-draft';
import { SetTour } from './set-tour';

function LeadFollowUp({
  id,
  name,
  ...rest
}: Pick<Lead, 'id' | 'name' | 'status' | 'note' | 'remindOn'>) {
  return <FollowUp about={name} {...rest} followUp={useLeadFollowUp(id)} />;
}

function LeadAgent({ id, name, agent }: Pick<Lead, 'id' | 'name' | 'agent'>) {
  return <AssignAgent about={name} agent={agent} assign={useAssignLead(id)} />;
}

/** `canAssign`: quản lý thấy khách của cả công ty và chuyển được cho người khác. */
function LeadItem({ lead, canAssign }: { lead: Lead; canAssign: boolean }) {
  const { id, name, email, phone, message, createdAt, listing, agent } = lead;
  const { status, note, remindOn } = lead;
  return (
    <MessageItem>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-h3 font-semibold break-words">{name}</h2>
        <LocalTime value={createdAt} className="text-small text-text-muted" />
      </div>
      <MessageHome listing={listing} />
      <MessageTour {...lead} />
      {message ? <p className="max-w-[65ch] break-words whitespace-pre-line">{message}</p> : null}
      <div className="flex flex-wrap gap-2">
        {email ? (
          <Button asChild variant="secondary" className="max-w-full">
            <a href={`mailto:${email}`}>
              <Mail aria-hidden className="size-5 shrink-0" />
              <span className="truncate">{email}</span>
            </a>
          </Button>
        ) : null}
        {phone ? (
          <Button asChild variant="secondary">
            <a href={`tel:${phone}`}>
              <Phone aria-hidden className="size-5" />
              <span dir="ltr">{formatUsPhone(phone)}</span>
            </a>
          </Button>
        ) : null}
        <ReplyDraft lead={lead} />
        {listing.isRemoved ? null : <SetTour lead={lead} />}
      </div>
      {canAssign ? <LeadAgent id={id} name={name} agent={agent} /> : null}
      <LeadFollowUp id={id} name={name} status={status} note={note} remindOn={remindOn} />
    </MessageItem>
  );
}

function DownloadLeads() {
  const { t } = useTranslation();
  const download = useDownloadLeads();
  return (
    <Button
      variant="secondary"
      loading={download.isPending}
      onClick={() =>
        download.mutate(undefined, {
          onSuccess: () =>
            toast.success(t('inbox.downloaded', { max: formatNumber(LEAD_EXPORT_LIMIT) })),
          onError: () => toast.error(t('inbox.downloadFailed')),
        })
      }
    >
      <Download aria-hidden className="size-5" />
      {t('inbox.download')}
    </Button>
  );
}

interface LeadListProps {
  filter: InboxFilter;
  canAssign: boolean;
  /** Hàng lọc theo trạng thái và người phụ trách, nằm giữa ô tìm và danh sách. */
  children: ReactNode;
}

export function LeadList({ filter, canAssign, children }: LeadListProps) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const isFiltered = Boolean(text || filter.status || filter.agentId || filter.due);
  return (
    <>
      <div className="flex flex-col gap-4">
        <ListToolbar
          search={{ label: t('inbox.searchBuyers'), value: text, onCommit: setText }}
          action={
            <div className="flex flex-wrap gap-2 *:flex-auto">
              {canAssign ? <DownloadLeads /> : null}
              <AddClient />
            </div>
          }
        />
        {children}
      </div>
      <MessageList
        query={useLeads({ ...filter, text })}
        emptyTitle={t(
          filter.due && !text
            ? 'inbox.dueEmptyTitle'
            : isFiltered
              ? 'inbox.emptyStatusTitle'
              : 'inbox.buyersEmptyTitle',
        )}
        emptyHint={t(
          text
            ? 'inbox.emptySearchHint'
            : filter.due
              ? 'inbox.dueEmptyHint'
              : isFiltered
                ? 'inbox.emptyStatusHint'
                : 'inbox.buyersEmptyHint',
        )}
      >
        {(lead) => <LeadItem key={lead.id} lead={lead} canAssign={canAssign} />}
      </MessageList>
    </>
  );
}

/** Các buổi hẹn từ hôm nay, gần nhất trước. */
export function TourList({ agentId, canAssign }: { agentId?: string; canAssign: boolean }) {
  const { t } = useTranslation();
  return (
    <MessageList
      query={useTours(agentId)}
      emptyTitle={t('inbox.toursEmptyTitle')}
      emptyHint={t('inbox.toursEmptyHint')}
      loadingLabel={t('inbox.toursLoading')}
      moreLabel={t('inbox.toursMore')}
    >
      {(lead) => <LeadItem key={lead.id} lead={lead} canAssign={canAssign} />}
    </MessageList>
  );
}
