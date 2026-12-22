'use client';

import type { LeadStatus, SellerRequest } from '@homes/shared';
import { Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LocalTime } from '@/components/common/local-time';
import { MessageItem, MessageList } from '@/components/common/message-list';
import { Button } from '@/components/ui/button';
import { FollowUp } from '@/components/common/follow-up';
import { formatUsPhone } from '@/lib/utils';
import { useSellerRequestFollowUp, useSellerRequests } from '../hooks';

function RequestFollowUp({
  id,
  address,
  status,
  note,
}: Pick<SellerRequest, 'id' | 'address' | 'status' | 'note'>) {
  const followUp = useSellerRequestFollowUp(id);
  return <FollowUp about={address} status={status} note={note} followUp={followUp} />;
}

export function SellerRequestList({ status }: { status?: LeadStatus }) {
  const { t } = useTranslation();
  return (
    <MessageList
      query={useSellerRequests(status)}
      emptyTitle={t(status ? 'inbox.emptyStatusTitle' : 'inbox.sellersEmptyTitle')}
      emptyHint={t(status ? 'inbox.emptyStatusHint' : 'inbox.sellersEmptyHint')}
    >
      {({ id, address, phone, createdAt, ...rest }) => (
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
          <RequestFollowUp id={id} address={address} {...rest} />
        </MessageItem>
      )}
    </MessageList>
  );
}
