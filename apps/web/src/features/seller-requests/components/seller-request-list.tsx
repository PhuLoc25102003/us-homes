'use client';

import type { SellerRequest } from '@homes/shared';
import { Phone } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AssignAgent } from '@/components/common/assign-agent';
import { CoveringNote } from '@/components/common/covering-note';
import { ListToolbar } from '@/components/common/list-toolbar';
import { LocalTime } from '@/components/common/local-time';
import { MessageItem, MessageList } from '@/components/common/message-list';
import { Button } from '@/components/ui/button';
import { FollowUp } from '@/components/common/follow-up';
import { formatUsPhone } from '@/lib/utils';
import {
  isGone,
  useAssignSellerRequest,
  useSellerRequestFollowUp,
  useSellerRequests,
} from '../hooks';
import type { InboxFilter } from '../queries';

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

interface Viewer {
  id: string;
  name: string;
  canAssign: boolean;
}

interface SellerRequestListProps {
  filter: InboxFilter;
  viewer: Viewer;
  /** Hàng lọc theo trạng thái và người phụ trách, nằm giữa ô tìm và danh sách. */
  children: ReactNode;
}

export function SellerRequestList({ filter, viewer, children }: SellerRequestListProps) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const isFiltered = Boolean(text || filter.status || filter.agentId || filter.due);
  return (
    <>
      <div className="flex flex-col gap-4">
        <ListToolbar search={{ label: t('inbox.searchSellers'), value: text, onCommit: setText }} />
        {children}
      </div>
      <MessageList
        query={useSellerRequests({ ...filter, text })}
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
        {({ id, address, phone, createdAt, agent, ...rest }) => (
          <MessageItem key={id}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h2 className="text-h3 font-semibold break-words">{address}</h2>
              <LocalTime value={createdAt} className="text-small text-text-muted" />
            </div>
            <Button asChild variant="secondary" className="self-start">
              <a href={`tel:${phone}`}>
                <Phone aria-hidden className="size-5" />
                <span dir="ltr">{formatUsPhone(phone)}</span>
              </a>
            </Button>
            <RequestAgent id={id} address={address} agent={agent} viewer={viewer} />
            <RequestFollowUp id={id} address={address} {...rest} />
          </MessageItem>
        )}
      </MessageList>
    </>
  );
}
