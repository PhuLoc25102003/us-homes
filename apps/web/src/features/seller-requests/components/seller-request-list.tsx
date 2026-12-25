'use client';

import type { SellerRequest } from '@homes/shared';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AssignAgent } from '@/components/common/assign-agent';
import { CallButton } from '@/components/common/call-button';
import { Conversation } from '@/components/common/conversation';
import { CoveringNote } from '@/components/common/covering-note';
import { ListToolbar } from '@/components/common/list-toolbar';
import { LocalTime } from '@/components/common/local-time';
import { MessageComposer } from '@/components/common/message-composer';
import { StartingTexts } from '@/components/common/starting-texts';
import { MessageSplit } from '@/components/common/message-list';
import { MessageRow, TeamSection } from '@/components/common/message-row';
import { Button } from '@/components/ui/button';
import { FollowUp } from '@/components/common/follow-up';
import {
  isGone,
  useAssignSellerRequest,
  useSellerRequestFollowUp,
  useSellerRequests,
  useWriteToOwner,
} from '../hooks';
import type { InboxFilter } from '../queries';
import { SaleHome } from './sale-home';

function RequestFollowUp({
  id,
  address,
  ...rest
}: Pick<SellerRequest, 'id' | 'address' | 'status' | 'note' | 'remindOn'>) {
  const followUp = useSellerRequestFollowUp(id);
  return <FollowUp about={address} {...rest} followUp={followUp} />;
}

type RequestAgentProps = Pick<SellerRequest, 'id' | 'address' | 'agent'> & { viewer: Viewer };

/** Quản lý giao cho ai cũng được. Agent nhận về mình hoặc trả lại; việc trực thay thì không đổi người. */
function RequestAgent({ id, address, agent, viewer }: RequestAgentProps) {
  const { t } = useTranslation();
  const assign = useAssignSellerRequest(id);
  if (viewer.canAssign) {
    return <AssignAgent about={address} agent={agent} assign={assign} canClear />;
  }
  const isMine = agent?.id === viewer.id;
  if (agent && !isMine) return <CoveringNote name={agent.name} />;
  const next = isMine ? null : { id: viewer.id, name: viewer.name };
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="text-small text-text-muted">{t(isMine ? 'assign.mine' : 'assign.open')}</p>
      <Button
        variant={isMine ? 'ghost' : 'secondary'}
        aria-label={t(isMine ? 'assign.giveBackOf' : 'assign.takeOf', { about: address })}
        onClick={() =>
          assign.mutate(
            { next: { agent: next }, previous: { agent } },
            {
              onSuccess: () => toast.success(t(isMine ? 'assign.gaveBack' : 'assign.took')),
              onError: (error) => toast.error(t(isGone(error) ? 'assign.taken' : 'assign.failed')),
            },
          )
        }
      >
        {t(isMine ? 'assign.giveBack' : 'assign.take')}
      </Button>
    </div>
  );
}

function WriteToOwner({ request }: { request: SellerRequest }) {
  const { t } = useTranslation();
  return (
    <MessageComposer
      threadId={request.id}
      label={t('mySale.writeOwner')}
      send={useWriteToOwner(request)}
    >
      {(draft) => (
        <div className="flex">
          <StartingTexts draft={draft} subject={{ name: '', address: request.address }} />
        </div>
      )}
    </MessageComposer>
  );
}

function RequestRow({ request }: { request: SellerRequest }) {
  const [last] = request.replies;
  return (
    <MessageRow name={request.address} {...request}>
      {last?.fromClient ? (
        <span dir="auto" className="line-clamp-2 text-small break-words">
          {last.message}
        </span>
      ) : null}
    </MessageRow>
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
  /** Ô lọc theo trạng thái và người phụ trách, nằm giữa ô tìm và danh sách. */
  children: ReactNode;
}

export function SellerRequestList({ filter, viewer, children }: SellerRequestListProps) {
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
      head={({ address, phone, createdAt }) => (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-2">
          <div className="min-w-0">
            <h2 className="text-h2 font-semibold break-words">{address}</h2>
            <LocalTime value={createdAt} className="text-small text-text-muted" />
          </div>
          <CallButton phone={phone} />
        </div>
      )}
      foot={(request) =>
        request.hasAccount ? (
          <WriteToOwner request={request} />
        ) : (
          <p className="text-small text-text-muted">{t('mySale.noAccount')}</p>
        )
      }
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
      {({ id, address, agent, status, note, remindOn, hasAccount, home, ...thread }) => (
        <>
          {hasAccount ? (
            <>
              <Conversation
                {...thread}
                author={t('mySale.owner')}
                noMessage={t('mySale.ownerAsked')}
                isFollowed
              />
              <div>
                <SaleHome id={id} address={address} home={home} />
              </div>
            </>
          ) : null}
          <TeamSection>
            <RequestAgent id={id} address={address} agent={agent} viewer={viewer} />
            <RequestFollowUp id={id} {...{ address, status, note, remindOn }} />
          </TeamSection>
        </>
      )}
    </MessageSplit>
  );
}
