'use client';

import { LEAD_EXPORT_LIMIT, type Lead } from '@homes/shared';
import { Download } from 'lucide-react';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppLink } from '@/components/common/app-link';
import { AssignAgent } from '@/components/common/assign-agent';
import { Conversation } from '@/components/common/conversation';
import { CoveringNote } from '@/components/common/covering-note';
import { FollowUp } from '@/components/common/follow-up';
import { ListToolbar } from '@/components/common/list-toolbar';
import { MessageItem, MessageList, MessageSplit } from '@/components/common/message-list';
import { MessageRow, TeamSection } from '@/components/common/message-row';
import { AccountError } from '@/components/common/account-error';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { formatNumber } from '@/lib/utils';
import {
  useAssignLead,
  useDownloadLeads,
  useHomeSets,
  useLeadFollowUp,
  useLeads,
  useTours,
} from '../hooks';
import type { InboxFilter } from '../queries';
import { AddClient } from './add-client';
import { ContactButtons, MessageHome, MessageTour, TourLine } from './message-parts';
import { SentHomes } from './offered-homes';
import { ReplyDraft } from './reply-draft';
import { SendHomes } from './send-homes';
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
  const { listing, tour, tourDate, tourPart } = lead;
  // Khách vừa viết thêm thì đó mới là điều cần đọc.
  const latest = lead.replies[0]?.fromClient ? lead.replies[0].message : null;
  const message = latest ?? lead.message;
  return (
    <MessageRow {...lead}>
      <span className="truncate text-small text-text-muted">
        {`${listing.addressLine}, ${listing.city}`}
      </span>
      {!latest && (tour || (tourDate && tourPart)) ? (
        <TourLine {...lead} />
      ) : message ? (
        <span dir="auto" className="line-clamp-2 text-small break-words">
          {message}
        </span>
      ) : null}
    </MessageRow>
  );
}

/** Lời hai bên, xen các lần gửi nhà. API trả nhà đã gửi của mọi tin cùng khách, ở đây chỉ lấy của tin này. */
function LeadThread({ lead, isFollowed }: { lead: Lead; isFollowed?: boolean }) {
  const { t } = useTranslation();
  const homes = useHomeSets(lead.id);
  const sets =
    homes.data?.pages.flatMap(({ data }) => data).filter(({ leadId }) => leadId === lead.id) ?? [];
  return (
    <>
      {homes.hasNextPage ? (
        <Button
          variant="secondary"
          className="self-center"
          loading={homes.isFetchingNextPage}
          onClick={() => void homes.fetchNextPage()}
        >
          {t('homeSet.more')}
        </Button>
      ) : null}
      <Conversation
        {...lead}
        author={lead.name}
        isFollowed={isFollowed}
        visit={<MessageTour {...lead} />}
        extras={sets.map((set) => ({
          id: set.id,
          createdAt: set.createdAt,
          author: lead.agent?.name ?? t('reply.formerStaff'),
          content: <SentHomes set={set} />,
        }))}
      />
      {homes.isPending ? (
        <LoadingState label={t('states.loading')}>
          <Skeleton className="h-28" />
        </LoadingState>
      ) : null}
      {homes.error && !homes.data ? (
        <AccountError error={homes.error} onRetry={() => void homes.refetch()} />
      ) : null}
    </>
  );
}

interface LeadPartProps {
  lead: Lead;
  viewer: LeadViewer;
}

function LeadHead({ lead: { id, name, listing } }: { lead: Lead }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h2 className="min-w-0 text-h2 font-semibold break-words">{name}</h2>
        <AppLink
          href={toPath(routes.client(id))}
          className="inline-flex min-h-11 items-center text-small underline"
        >
          {t('client.open')}
        </AppLink>
      </div>
      <MessageHome listing={listing} />
    </>
  );
}

function LeadActions({ lead, viewer }: LeadPartProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <ReplyDraft lead={lead} sender={viewer.name} />
      <SendHomes client={lead} />
      {lead.listing.isRemoved ? null : <SetTour lead={lead} />}
    </div>
  );
}

function LeadTeam({ lead, viewer }: LeadPartProps) {
  const { id, name, agent, status, outcome, note, remindOn } = lead;
  return (
    <TeamSection>
      {viewer.canAssign ? (
        <LeadAgent id={id} name={name} agent={agent} />
      ) : agent && agent.id !== viewer.id ? (
        <CoveringNote name={agent.name} />
      ) : null}
      <LeadFollowUp {...{ id, name, status, outcome, note, remindOn }} />
    </TeamSection>
  );
}

/** Hộp thư: tên khách và hàng nút đứng yên, chỉ cuộc trò chuyện cuộn. */
function LeadSplit({
  viewer,
  ...list
}: { viewer: LeadViewer } & Pick<
  ComponentProps<typeof MessageSplit<Lead>>,
  'query' | 'emptyTitle' | 'emptyHint' | 'loadingLabel' | 'moreLabel'
>) {
  return (
    <MessageSplit
      {...list}
      nameOf={({ name }) => name}
      row={(lead) => <LeadRow lead={lead} />}
      head={(lead) => <LeadHead lead={lead} />}
      foot={(lead) => <LeadActions lead={lead} viewer={viewer} />}
      isFootTall
    >
      {(lead) => (
        <>
          <LeadThread lead={lead} isFollowed />
          {lead.email || lead.phone ? (
            <div className="flex flex-wrap gap-2">
              <ContactButtons email={lead.email} phone={lead.phone} />
            </div>
          ) : null}
          <LeadTeam lead={lead} viewer={viewer} />
        </>
      )}
    </MessageSplit>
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
      <LeadSplit
        viewer={viewer}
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
      />
    </>
  );
}

/** Các buổi hẹn từ hôm nay, gần nhất trước. */
export function TourList({ agentId, viewer }: { agentId?: string; viewer: LeadViewer }) {
  const { t } = useTranslation();
  return (
    <LeadSplit
      viewer={viewer}
      query={useTours(agentId)}
      emptyTitle={t('inbox.toursEmptyTitle')}
      emptyHint={t('inbox.toursEmptyHint')}
      loadingLabel={t('inbox.toursLoading')}
      moreLabel={t('inbox.toursMore')}
    />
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
          <div>
            <MessageHome listing={lead.listing} />
          </div>
          <LeadThread lead={lead} />
          <LeadActions lead={lead} viewer={viewer} />
          <LeadTeam lead={lead} viewer={viewer} />
        </MessageItem>
      )}
    </MessageList>
  );
}
