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
import { MessageItem, MessageList } from '@/components/common/message-list';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { formatNumber } from '@/lib/utils';
import { useAssignLead, useDownloadLeads, useLeadFollowUp, useLeads, useTours } from '../hooks';
import type { InboxFilter } from '../queries';
import { AddClient } from './add-client';
import { ContactButtons, MessageHome, MessageTour } from './message-parts';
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
  /** Quản lý thấy khách của cả công ty và chuyển được cho người khác. */
  canAssign: boolean;
}

interface LeadItemProps {
  lead: Lead;
  viewer: LeadViewer;
  /** Trong hồ sơ khách: tên và cách liên hệ đã có ở đầu trang. */
  inProfile?: boolean;
}

function LeadItem({ lead, viewer, inProfile = false }: LeadItemProps) {
  const toPath = useLocalePath();
  const { id, name, email, phone, message, createdAt, listing, agent } = lead;
  const { status, outcome, note, remindOn } = lead;
  return (
    <MessageItem>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        {inProfile ? (
          <h3 className="font-medium">
            <MessageHome listing={listing} />
          </h3>
        ) : (
          <h2 className="min-w-0 text-h3 font-semibold break-words">
            <AppLink
              href={toPath(routes.client(id))}
              className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
            >
              {name}
            </AppLink>
          </h2>
        )}
        <LocalTime value={createdAt} className="text-small text-text-muted" />
      </div>
      {inProfile ? null : <MessageHome listing={listing} />}
      <MessageTour {...lead} />
      {message ? (
        <p dir="auto" className="max-w-[65ch] break-words whitespace-pre-line">
          {message}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {inProfile ? null : <ContactButtons email={email} phone={phone} />}
        <ReplyDraft lead={lead} />
        {listing.isRemoved ? null : <SetTour lead={lead} />}
      </div>
      {viewer.canAssign ? (
        <LeadAgent id={id} name={name} agent={agent} />
      ) : agent && agent.id !== viewer.id ? (
        <CoveringNote name={agent.name} />
      ) : null}
      <LeadFollowUp {...{ id, name, status, outcome, note, remindOn }} />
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
        {(lead) => <LeadItem key={lead.id} lead={lead} viewer={viewer} />}
      </MessageList>
    </>
  );
}

/** Các buổi hẹn từ hôm nay, gần nhất trước. */
export function TourList({ agentId, viewer }: { agentId?: string; viewer: LeadViewer }) {
  const { t } = useTranslation();
  return (
    <MessageList
      query={useTours(agentId)}
      emptyTitle={t('inbox.toursEmptyTitle')}
      emptyHint={t('inbox.toursEmptyHint')}
      loadingLabel={t('inbox.toursLoading')}
      moreLabel={t('inbox.toursMore')}
    >
      {(lead) => <LeadItem key={lead.id} lead={lead} viewer={viewer} />}
    </MessageList>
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
      {(lead) => <LeadItem key={lead.id} lead={lead} viewer={viewer} inProfile />}
    </MessageList>
  );
}
