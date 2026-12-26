'use client';

import type { LeadReply } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { ChatText, ChatTurns } from './chat-turns';

interface Props {
  /** Yêu cầu mở đầu cuộc trò chuyện. */
  asked: string;
  createdAt: string;
  /** Mới nhất trước. */
  replies: LeadReply[];
  replyCount: number;
  /** Người gửi yêu cầu. Trống khi chính người đang xem gửi. */
  author?: string;
}

/** Yêu cầu của chủ nhà rồi tới lời hai bên, cũ trước. Dùng cho cả hai phía. */
export function Conversation({ author, asked, createdAt, replies, replyCount }: Props) {
  const { t } = useTranslation();
  const isClient = author === undefined;
  const clientName = author ?? t('sent.you');
  return (
    <ChatTurns
      turns={[
        {
          id: 'asked',
          createdAt,
          author: clientName,
          isMine: isClient,
          content: <ChatText>{asked}</ChatText>,
          under:
            replyCount > replies.length ? (
              <p className="mt-4 text-small text-text-muted">
                {t('reply.cut', { shown: replies.length, total: replyCount })}
              </p>
            ) : null,
        },
        ...replies.toReversed().map((reply) => ({
          id: reply.id,
          createdAt: reply.createdAt,
          author: reply.fromClient ? clientName : (reply.senderName ?? t('reply.formerStaff')),
          isMine: reply.fromClient === isClient,
          content: <ChatText>{reply.message}</ChatText>,
        })),
      ]}
    />
  );
}
