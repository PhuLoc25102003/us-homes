'use client';

import type { SellerRequest } from '@homes/shared';
import { Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AssignAgent } from '@/components/common/assign-agent';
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
  status,
  note,
}: Pick<SellerRequest, 'id' | 'address' | 'status' | 'note'>) {
  const followUp = useSellerRequestFollowUp(id);
  return <FollowUp about={address} status={status} note={note} followUp={followUp} />;
}

type RequestAgentProps = Pick<SellerRequest, 'id' | 'address' | 'agent'> & { viewer: Viewer };

/** Quản lý giao cho ai cũng được. Agent nhận về mình hoặc trả lại. */
function RequestAgent({ id, address, agent, viewer }: RequestAgentProps) {
  const { t } = useTranslation();
  const assign = useAssignSellerRequest(id);
  if (viewer.canAssign) {
    return <AssignAgent about={address} agent={agent} assign={assign} canClear />;
  }
  const isMine = agent?.id === viewer.id;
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

export function SellerRequestList({ filter, viewer }: { filter: InboxFilter; viewer: Viewer }) {
  const isFiltered = Boolean(filter.status || filter.agentId);
  const { t } = useTranslation();
  return (
    <MessageList
      query={useSellerRequests(filter)}
      emptyTitle={t(isFiltered ? 'inbox.emptyStatusTitle' : 'inbox.sellersEmptyTitle')}
      emptyHint={t(isFiltered ? 'inbox.emptyStatusHint' : 'inbox.sellersEmptyHint')}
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
              {formatUsPhone(phone)}
            </a>
          </Button>
          <RequestAgent id={id} address={address} agent={agent} viewer={viewer} />
          <RequestFollowUp id={id} address={address} {...rest} />
        </MessageItem>
      )}
    </MessageList>
  );
}
