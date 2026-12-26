'use client';

import type { LeadReply } from '@homes/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useStickToEnd } from '@/lib/use-stick-to-end';
import { cn } from '@/lib/utils';
import { LocalTime } from './local-time';

interface Props {
  /** Trống thì hiện `noMessage`. */
  message?: string;
  /** Mặc định nói về tin chỉ có thông tin liên hệ. */
  noMessage?: string;
  createdAt: string;
  /** Mới nhất trước. */
  replies: LeadReply[];
  replyCount: number;
  /** Người gửi tin đầu. Trống khi chính người đang xem gửi. */
  author?: string;
  /** Mở ở lời mới nhất và giữ ở đó. */
  isFollowed?: boolean;
  /** Giờ hẹn xem nhà, luôn ở sau lời cuối. */
  visit?: ReactNode;
  /** Thứ khác lời nhắn do công ty gửi, xen vào theo thời gian. */
  extras?: { id: string; createdAt: string; author: string; content: ReactNode }[];
}

const BUBBLE = 'max-w-[min(65ch,90%)] rounded-xl px-4 py-3';
/** Lời của phía người đang xem nằm bên phải, như mọi ứng dụng nhắn tin. */
export const bubble = (isMine: boolean) =>
  cn(BUBBLE, isMine ? 'self-end bg-primary-soft' : 'self-start bg-surface-muted');

/** Tin đầu của khách rồi tới lời hai bên, cũ trước. Dùng cho cả hai phía. */
export function Conversation({
  author,
  message = '',
  noMessage,
  createdAt,
  replies,
  replyCount,
  isFollowed = false,
  visit,
  extras = [],
}: Props) {
  const { t } = useTranslation();
  const isClient = author === undefined;
  const turns = [
    ...replies.map((reply) => ({
      ...reply,
      isMine: reply.fromClient === isClient,
      author: reply.fromClient
        ? (author ?? t('sent.you'))
        : (reply.senderName ?? t('reply.formerStaff')),
      content: (
        <p dir="auto" className="mt-1 break-words whitespace-pre-line">
          {reply.message}
        </p>
      ),
    })),
    ...extras.map((extra) => ({ ...extra, isMine: !isClient })),
  ].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const own = turns.findLast(({ isMine }) => isMine);
  const list = useStickToEnd<HTMLOListElement>(own?.id);
  return (
    // `scroll-mb`: chừa chỗ cho hàng dính ở đáy khung.
    <ol ref={isFollowed ? list : undefined} className="flex scroll-mb-48 flex-col gap-3">
      <li className={bubble(isClient)}>
        <p className="text-small text-text-muted">
          {author ?? t('sent.you')}, <LocalTime value={createdAt} />
        </p>
        {message ? (
          <p dir="auto" className="mt-1 break-words whitespace-pre-line">
            {message}
          </p>
        ) : (
          <p className="mt-1 text-text-muted">{noMessage ?? t('inbox.noMessage')}</p>
        )}
      </li>
      {replyCount > replies.length ? (
        <li className="text-small text-text-muted">
          {t('reply.cut', { shown: replies.length, total: replyCount })}
        </li>
      ) : null}
      {turns.map((turn) => (
        <li key={turn.id} className={bubble(turn.isMine)}>
          <p className="text-small text-text-muted">
            {turn.author}, <LocalTime value={turn.createdAt} />
          </p>
          {turn.content}
        </li>
      ))}
      {visit ? <li className="flex flex-col gap-3 pt-2 empty:hidden">{visit}</li> : null}
    </ol>
  );
}
