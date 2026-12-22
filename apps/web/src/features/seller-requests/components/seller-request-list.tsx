'use client';

import { Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LocalTime } from '@/components/common/local-time';
import { MessageItem, MessageList } from '@/components/common/message-list';
import { Button } from '@/components/ui/button';
import { formatUsPhone } from '@/lib/utils';
import { useSellerRequests } from '../hooks';

export function SellerRequestList() {
  const { t } = useTranslation();
  return (
    <MessageList
      query={useSellerRequests()}
      emptyTitle={t('inbox.sellersEmptyTitle')}
      emptyHint={t('inbox.sellersEmptyHint')}
    >
      {({ id, address, phone, createdAt }) => (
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
        </MessageItem>
      )}
    </MessageList>
  );
}
