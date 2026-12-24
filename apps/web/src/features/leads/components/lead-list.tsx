'use client';

import { LEAD_EXPORT_LIMIT, type Lead } from '@homes/shared';
import { Download } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppLink } from '@/components/common/app-link';
import { AssignAgent } from '@/components/common/assign-agent';
import { CoveringNote } from '@/components/common/covering-note';
import { FollowUp } from '@/components/common/follow-up';
import { ListToolbar } from '@/components/common/list-toolbar';
import { LocalTime } from '@/components/common/local-time';
import { MessageItem, MessageList, MessageSplit } from '@/components/common/message-list';
import { MessageRow, TeamSection } from '@/components/common/message-row';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatNumber } from '@/lib/utils';
import { useAssignLead, useDownloadLeads, useLeadFollowUp, useLeads, useTours } from '../hooks';
import type { InboxFilter } from '../queries';
import { AddClient } from './add-client';
import { ContactButtons, MessageHome, MessageTour, TourLine } from './message-parts';
import { ReplyDraft } from './reply-draft';
import { SetTour } from './set-tour';

function LeadFollowUp({
  id,
  name,
  ...rest
}: Pick<Lead, 'id' | 'name' | 'status' | 'outcome' | 'note' | 'remindOn'>) {
  return <FollowUp about={name} {...rest} followUp={useLeadFollowUp(id)} />;
}

function LeadAgent({ id, name, agent }: Pick<Lead, 'id' | 'name' | 'agent'>) {
  return <AssignAgent about={name} agent={agent} assign={useAssignLead(id)} />;
}

export interface LeadViewer {
  id: string;
  /** Ký cuối mail trả lời. */
  name: string;
  /** Quản lý thấy khách của cả công ty và chuyển được cho người khác. */
  canAssign: boolean;
}

function LeadRow({ lead }: { lead: Lead }) {
  const { listing, message, tour, tourDate, tourPart } = lead;
  return (
    <MessageRow {...lead}>
      <span className="truncate text-small text-text-muted">
        {`${listing.addressLine}, ${listing.city}`}
      </span>
      {tour || (tourDate && tourPart) ? (
        <TourLine {...lead} />
      ) : message ? (
        <span dir="auto" className="line-clamp-2 text-small break-words">
          {message}
        </span>
      ) : null}
    </MessageRow>
  );
}

/** Lời khách rồi tới các mail đã trả lời, cũ trước như một cuộc trò chuyện. */
function Conversation({ lead }: { lead: Lead }) {
  const { t } = useTranslation();
  const { name, message, createdAt, replies, replyCount } = lead;
  const bubble = 'max-w-[min(65ch,90%)] rounded-xl px-4 py-3';
  return (
    <ol className="flex flex-col gap-3">
      <li className={cn(bubble, 'self-start bg-surface-muted')}>
        <p className="text-small text-text-muted">
          {name}, <LocalTime value={createdAt} />
        </p>
        {message ? (
          <p dir="auto" className="mt-1 break-words whitespace-pre-line">
            {message}
          </p>
        ) : (
          <p className="mt-1 text-text-muted">{t('inbox.noMessage')}</p>
        )}
      </li>
      {replyCount > replies.length ? (
        <li className="text-small text-text-muted">
          {t('reply.cut', { shown: replies.length, total: replyCount })}
        </li>
      ) : null}
      {replies.toReversed().map((reply) => (
        <li key={reply.id} className={cn(bubble, 'self-end bg-primary-soft')}>
          <p className="text-small text-text-muted">
            {reply.senderName ?? t('reply.formerStaff')}, <LocalTime value={reply.createdAt} />
          </p>
          <p dir="auto" className="mt-1 break-words whitespace-pre-line">
            {reply.message}
          </p>
        </li>
      ))}
    </ol>
  );
}

interface LeadDetailProps {
  lead: Lead;
  viewer: LeadViewer;
  /** Trong hồ sơ khách: tên và cách liên hệ đã có ở đầu trang. */
  inProfile?: boolean;
}

function LeadDetail({ lead, viewer, inProfile = false }: LeadDetailProps) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const { id, name, email, phone, listing, agent } = lead;
  const { status, outcome, note, remindOn } = lead;
  return (
    <>
      <div>
        {inProfile ? null : (
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <h2 className="min-w-0 text-h2 font-semibold break-words">{name}</h2>
            <AppLink
              href={toPath(routes.client(id))}
              className="inline-flex min-h-11 items-center text-small underline"
            >
              {t('client.open')}
            </AppLink>
          </div>
        )}
        <MessageHome listing={listing} />
      </div>
      <Conversation lead={lead} />
      <MessageTour {...lead} />
      <div className="flex flex-wrap gap-2">
        <ReplyDraft lead={lead} sender={viewer.name} />
        {listing.isRemoved ? null : <SetTour lead={lead} />}
        {inProfile ? null : <ContactButtons email={email} phone={phone} />}
      </div>
      <TeamSection>
        {viewer.canAssign ? (
          <LeadAgent id={id} name={name} agent={agent} />
        ) : agent && agent.id !== viewer.id ? (
          <CoveringNote name={agent.name} />
        ) : null}
        <LeadFollowUp {...{ id, name, status, outcome, note, remindOn }} />
      </TeamSection>
    </>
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
  viewer: LeadViewer;
  /** Hàng lọc theo trạng thái và người phụ trách, nằm giữa ô tìm và danh sách. */
  children: ReactNode;
}

export function LeadList({ filter, viewer, children }: LeadListProps) {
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
              {viewer.canAssign ? <DownloadLeads /> : null}
              <AddClient />
            </div>
          }
        />
        {children}
      </div>
      <MessageSplit
        query={useLeads({ ...filter, text })}
        nameOf={({ name }) => name}
        row={(lead) => <LeadRow lead={lead} />}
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
        {(lead) => <LeadDetail lead={lead} viewer={viewer} />}
      </MessageSplit>
    </>
  );
}

/** Các buổi hẹn từ hôm nay, gần nhất trước. */
export function TourList({ agentId, viewer }: { agentId?: string; viewer: LeadViewer }) {
  const { t } = useTranslation();
  return (
    <MessageSplit
      query={useTours(agentId)}
      nameOf={({ name }) => name}
      row={(lead) => <LeadRow lead={lead} />}
      emptyTitle={t('inbox.toursEmptyTitle')}
      emptyHint={t('inbox.toursEmptyHint')}
      loadingLabel={t('inbox.toursLoading')}
      moreLabel={t('inbox.toursMore')}
    >
      {(lead) => <LeadDetail lead={lead} viewer={viewer} />}
    </MessageSplit>
  );
}

/** Mọi tin của cùng một khách, mới nhất trước. */
export function ClientMessages({ id, viewer }: { id: string; viewer: LeadViewer }) {
  const { t } = useTranslation();
  return (
    <MessageList
      query={useLeads({ sameClientAs: id })}
      emptyTitle={t('inbox.buyersEmptyTitle')}
      emptyHint={t('inbox.buyersEmptyHint')}
    >
      {(lead) => (
        <MessageItem key={lead.id} className="gap-4">
          <LeadDetail lead={lead} viewer={viewer} inProfile />
        </MessageItem>
      )}
    </MessageList>
  );
}
