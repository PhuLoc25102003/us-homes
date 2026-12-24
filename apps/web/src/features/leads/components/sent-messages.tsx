'use client';

import { useTranslation } from 'react-i18next';
import { MessageItem, MessageList } from '@/components/common/message-list';
import { useSentMessages } from '../hooks';
import { Conversation } from './conversation';
import { MessageHome, MessageTour } from './message-parts';

/** Tin người mua đã gửi cho agent và lời agent trả lời, mới nhất trước. */
export function SentMessages() {
  const { t } = useTranslation();
  return (
    <MessageList
      query={useSentMessages()}
      emptyTitle={t('sent.emptyTitle')}
      emptyHint={t('sent.emptyHint')}
    >
      {({ id, listing, message, createdAt, replies, replyCount, ...tour }) => (
        <MessageItem key={id}>
          <MessageHome listing={listing} />
          <MessageTour {...tour} isMine />
          <Conversation {...{ message, createdAt, replies, replyCount }} />
        </MessageItem>
      )}
    </MessageList>
  );
}
