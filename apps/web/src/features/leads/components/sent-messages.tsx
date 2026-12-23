'use client';

import { useTranslation } from 'react-i18next';
import { LocalTime } from '@/components/common/local-time';
import { MessageItem, MessageList } from '@/components/common/message-list';
import { useSentMessages } from '../hooks';
import { MessageHome, MessageTour } from './message-parts';

/** Tin người mua đã gửi cho agent, mới nhất trước. */
export function SentMessages() {
  const { t } = useTranslation();
  return (
    <MessageList
      query={useSentMessages()}
      emptyTitle={t('sent.emptyTitle')}
      emptyHint={t('sent.emptyHint')}
    >
      {({ id, listing, message, tourDate, tourPart, createdAt }) => (
        <MessageItem key={id}>
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <MessageHome listing={listing} />
            <LocalTime value={createdAt} className="text-small text-text-muted" />
          </div>
          <MessageTour tourDate={tourDate} tourPart={tourPart} isMine />
          {message ? (
            <p className="max-w-[65ch] break-words whitespace-pre-line">{message}</p>
          ) : null}
        </MessageItem>
      )}
    </MessageList>
  );
}
