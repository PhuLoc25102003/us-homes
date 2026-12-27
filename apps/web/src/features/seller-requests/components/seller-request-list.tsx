'use client';

import type { SellerRequest } from '@homes/shared';
import { House, Phone } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AssignAgent } from '@/components/common/assign-agent';
import { CallButton } from '@/components/common/call-button';
import { Conversation } from '@/components/common/conversation';
import { CoveringNote } from '@/components/common/covering-note';
import { ListToolbar } from '@/components/common/list-toolbar';
import { MessageComposer } from '@/components/common/message-composer';
import { StartingTexts } from '@/components/common/starting-texts';
import { MessageSplit } from '@/components/common/message-list';
import { LastWords, MessageRow, TeamSection } from '@/components/common/message-row';
import { Button } from '@/components/ui/button';
import { FollowUp } from '@/components/common/follow-up';
import { cn } from '@/lib/utils';
import {
  isGone,
  useAssignSellerRequest,
  useReadRequest,
  useSellerRequestFollowUp,
  useSellerRequests,
  useWriteToOwner,
} from '../hooks';
import type { InboxFilter } from '../queries';
import { LinkedHome, LinkHome } from './sale-home';

function RequestFollowUp({
  id,
  address,
  ...rest
}: Pick<SellerRequest, 'id' | 'address' | 'status' | 'note' | 'remindOn'>) {
  const followUp = useSellerRequestFollowUp(id);
  return <FollowUp about={address} {...rest} followUp={followUp} />;
}

type RequestAgentProps = Pick<SellerRequest, 'id' | 'address' | 'agent'> & { viewer: Viewer };

/** Nhận về mình, hoặc trả lại cho cả đội. */
function useTakeRequest({ id, agent, viewer }: Omit<RequestAgentProps, 'address'>) {
  const { t } = useTranslation();
  const assign = useAssignSellerRequest(id);
  // Nút biến mất ngay khi bấm, nên không dùng callback của `mutate`: chúng bị bỏ khi component không còn.
  return (isTaking: boolean) =>
    void assign
      .mutateAsync({
        next: { agent: isTaking ? { id: viewer.id, name: viewer.name } : null },
        previous: { agent },
      })
      .then(
        () => toast.success(t(isTaking ? 'assign.took' : 'assign.gaveBack')),
        (error: unknown) => toast.error(t(isGone(error) ? 'assign.taken' : 'assign.failed')),
      );
}

/** Quản lý giao cho ai cũng được. Agent trả lại được việc của mình; việc trực thay thì không đổi người. */
function RequestAgent({ id, address, agent, viewer }: RequestAgentProps) {
  const { t } = useTranslation();
  const assign = useAssignSellerRequest(id);
  const take = useTakeRequest({ id, agent, viewer });
  if (viewer.canAssign) {
    return <AssignAgent about={address} agent={agent} assign={assign} canClear />;
  }
  if (!agent) return null;
  if (agent.id !== viewer.id) return <CoveringNote name={agent.name} />;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="text-small text-text-muted">{t('assign.mine')}</p>
      <Button
        variant="ghost"
        aria-label={t('assign.giveBackOf', { about: address })}
        onClick={() => take(false)}
      >
        {t('assign.giveBack')}
      </Button>
    </div>
  );
}

/** Chưa ai nhận: việc đầu tiên phải làm, nên nằm ngay trong cuộc trò chuyện chứ không ở cột thông tin. */
function TakeRequest({ address, ...request }: RequestAgentProps) {
  const { t } = useTranslation();
  const take = useTakeRequest(request);
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <p className="text-small text-text-muted">{t('assign.open')}</p>
      <Button
        variant="secondary"
        aria-label={t('assign.takeOf', { about: address })}
        onClick={() => take(true)}
      >
        {t('assign.take')}
      </Button>
    </div>
  );
}

function WriteToOwner({ request }: { request: SellerRequest }) {
  const { t } = useTranslation();
  const { id, address, home } = request;
  return (
    <MessageComposer threadId={id} label={t('mySale.writeOwner')} send={useWriteToOwner(request)}>
      {(draft) => (
        <>
          <StartingTexts draft={draft} subject={{ name: '', address }} />
          {home ? null : <LinkHome id={id} address={address} />}
        </>
      )}
    </MessageComposer>
  );
}

/** Gửi lúc chưa đăng nhập thì không có chỗ nào để nhắn: chỉ còn gọi điện. */
function CallOwner({ phone }: { phone: string }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-small text-text-muted">{t('mySale.noAccount')}</p>
      <Button asChild>
        <a href={`tel:${phone}`}>
          <Phone aria-hidden className="size-5" />
          {t('reply.call')}
        </a>
      </Button>
    </div>
  );
}

/** Yêu cầu gọi theo địa chỉ, không có tên người, nên thay ảnh bằng hình căn nhà. */
function HomeMark({ className, iconClass }: { className?: string; iconClass?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-full bg-surface-muted text-text-muted',
        className,
      )}
    >
      <House className={cn('size-5', iconClass)} />
    </span>
  );
}

function OwnerKind({ hasAccount }: Pick<SellerRequest, 'hasAccount'>) {
  const { t } = useTranslation();
  return (
    <p className="text-small text-text-muted">
      {`${t('mySale.owner')}. ${t(hasAccount ? 'inbox.hasAccount' : 'inbox.guestNoEmail')}`}
    </p>
  );
}

function RequestRow({ request }: { request: SellerRequest }) {
  const [last] = request.replies;
  return (
    <span className="flex gap-3">
      <HomeMark className="mt-0.5" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <MessageRow name={request.address} {...request}>
          {last ? (
            <LastWords
              text={last.message}
              fromClient={last.fromClient}
              isUnread={request.isUnread}
            />
          ) : null}
        </MessageRow>
      </span>
    </span>
  );
}

/** Nhà nào, gọi số nào, đã gắn với căn nào trên trang, và việc nội bộ. */
function OwnerPanel({ request, viewer }: { request: SellerRequest; viewer: Viewer }) {
  const { id, address, phone, hasAccount, home, agent, status, note, remindOn } = request;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3 pe-12 2xl:pe-0">
        <HomeMark className="size-14" iconClass="size-6" />
        <div className="min-w-0">
          <p className="text-h3 font-semibold break-words">{address}</p>
          <OwnerKind hasAccount={hasAccount} />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <CallButton phone={phone} />
        {home ? <LinkedHome id={id} home={home} /> : null}
      </div>
      <TeamSection>
        <RequestFollowUp id={id} {...{ address, status, note, remindOn }} />
        <RequestAgent {...{ id, address, agent, viewer }} />
      </TeamSection>
    </div>
  );
}

function RequestConversation({ request }: { request: SellerRequest }) {
  const { t } = useTranslation();
  const { createdAt, replies, replyCount } = request;
  useReadRequest(request);
  return (
    <Conversation
      {...{ createdAt, replies, replyCount }}
      author={t('mySale.owner')}
      asked={t('mySale.ownerAsked')}
    />
  );
}

interface Viewer {
  id: string;
  name: string;
  canAssign: boolean;
}

interface SellerRequestListProps {
  filter: InboxFilter;
  viewer: Viewer;
  /** Cột thông tin đang ẩn, theo cookie. */
  isInfoHidden: boolean;
  /** Ô lọc theo trạng thái và người phụ trách, nằm giữa ô tìm và danh sách. */
  children: ReactNode;
}

export function SellerRequestList({
  filter,
  viewer,
  isInfoHidden,
  children,
}: SellerRequestListProps) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const isFiltered = Boolean(text || filter.status || filter.agentId || filter.due);
  return (
    <MessageSplit
      query={useSellerRequests({ ...filter, text })}
      tools={
        <>
          <ListToolbar
            search={{ label: t('inbox.searchSellers'), value: text, onCommit: setText }}
          />
          {children}
        </>
      }
      nameOf={({ address }) => address}
      row={(request) => <RequestRow request={request} />}
      head={({ address, hasAccount }) => (
        <div className="flex items-center gap-3">
          <HomeMark className="max-sm:hidden" />
          <div className="min-w-0">
            <h2 className="text-h3 font-semibold break-words">{address}</h2>
            <OwnerKind hasAccount={hasAccount} />
          </div>
        </div>
      )}
      foot={(request) => (
        <div className="flex flex-col gap-3">
          {viewer.canAssign || request.agent ? null : (
            <TakeRequest
              id={request.id}
              address={request.address}
              agent={request.agent}
              viewer={viewer}
            />
          )}
          {request.hasAccount ? (
            <WriteToOwner request={request} />
          ) : (
            <CallOwner phone={request.phone} />
          )}
        </div>
      )}
      side={{
        label: t('inbox.clientInfo'),
        hideLabel: t('inbox.hideClientInfo'),
        isHiddenAtFirst: isInfoHidden,
        content: (request) => <OwnerPanel request={request} viewer={viewer} />,
      }}
      emptyTitle={t(
        filter.due && !text
          ? 'inbox.dueEmptyTitle'
          : isFiltered
            ? 'inbox.emptyStatusTitle'
            : 'inbox.sellersEmptyTitle',
      )}
      emptyHint={t(
        text
          ? 'inbox.emptySearchHint'
          : filter.due
            ? 'inbox.dueEmptyHint'
            : isFiltered
              ? 'inbox.emptyStatusHint'
              : 'inbox.sellersEmptyHint',
      )}
    >
      {(request) => <RequestConversation request={request} />}
    </MessageSplit>
  );
}
