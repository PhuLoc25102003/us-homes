'use client';

import type { Lead } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { LocalTime } from '@/components/common/local-time';
import { cn } from '@/lib/utils';

type Props = Pick<Lead, 'message' | 'createdAt' | 'replies' | 'replyCount'> & {
  /** Người gửi tin đầu. Trống khi chính người đang xem gửi. */
  author?: string;
};

const BUBBLE = 'max-w-[min(65ch,90%)] rounded-xl px-4 py-3';
/** Lời của phía người đang xem nằm bên phải, như mọi ứng dụng nhắn tin. */
const side = (isMine: boolean) =>
  cn(BUBBLE, isMine ? 'self-end bg-primary-soft' : 'self-start bg-surface-muted');

/** Lời khách rồi tới các mail công ty đã trả lời, cũ trước. Dùng cho cả hai phía. */
export function Conversation({ author, message, createdAt, replies, replyCount }: Props) {
  const { t } = useTranslation();
  const isClient = author === undefined;
  return (
    <ol className="flex flex-col gap-3">
      <li className={side(isClient)}>
        <p className="text-small text-text-muted">
          {author ?? t('sent.you')}, <LocalTime value={createdAt} />
        </p>
        {message ? (
          <p dir="auto" className="mt-1 break-words whitespace-pre-line">
            {message}
          </p>
        ) : (
          <p className="mt-1 text-text-muted">{t('inbox.noMessage')}</p>
        )}
      </li>
      {replyCount > replies.length ? (
        <li className="text-small text-text-muted">
          {t('reply.cut', { shown: replies.length, total: replyCount })}
        </li>
      ) : null}
      {replies.toReversed().map((reply) => (
        <li key={reply.id} className={side(!isClient)}>
          <p className="text-small text-text-muted">
            {reply.senderName ?? t('reply.formerStaff')}, <LocalTime value={reply.createdAt} />
          </p>
          <p dir="auto" className="mt-1 break-words whitespace-pre-line">
            {reply.message}
          </p>
        </li>
      ))}
    </ol>
  );
}
