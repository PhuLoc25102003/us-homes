'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import { dayOfDate, formatChatDay } from '@/lib/format-day';
import { useLocale } from '@/lib/use-locale';
import { useStickToEnd } from '@/lib/use-stick-to-end';
import { cn } from '@/lib/utils';
import { LocalTime } from './local-time';

export interface ChatTurn {
  id: string;
  createdAt: string;
  author: string;
  /** Lời của phía người đang xem: nằm bên phải, như mọi ứng dụng nhắn tin. */
  isMine: boolean;
  /** Thẻ có ảnh hay thông tin, rộng hơn và không nằm liền với lời trước. */
  isCard?: boolean;
  /** Dòng nhỏ dưới tên, như đang nói về căn nào. */
  about?: string;
  content: ReactNode;
  /** Ngay dưới lời, như mail không đi được. */
  under?: ReactNode;
}

/** Hai lời của cùng một người cách nhau chưa tới mức này thì nằm liền nhau, tên và giờ ghi một lần. */
const GROUP_MS = 10 * 60_000;

const subscribe = () => () => {};
/** Ngày theo giờ của người xem. Server không biết múi giờ nên lúc đầu chia theo UTC. */
function useDayOf() {
  const isUtc = useSyncExternalStore(
    subscribe,
    () => false,
    () => true,
  );
  return (instant: string) => (isUtc ? instant.slice(0, 10) : dayOfDate(new Date(instant)));
}

interface Props {
  /** Cũ trước. */
  turns: ChatTurn[];
  /** Sau lời cuối. */
  children?: ReactNode;
}

/** Các lời của một cuộc trò chuyện, ngăn theo ngày, mở ở lời mới nhất. Chỉ dựng khi đã có dữ liệu. */
export function ChatTurns({ turns, children }: Props) {
  const locale = useLocale();
  const dayOf = useDayOf();
  const list = useStickToEnd<HTMLOListElement>(turns.findLast(({ isMine }) => isMine)?.id);
  return (
    // `mt-auto`: ít lời thì nằm sát ô viết. `scroll-mb`: chừa chỗ cho hàng dính ở đáy khung.
    <ol ref={list} className="mt-auto flex scroll-mb-48 flex-col">
      {turns.flatMap((turn, index) => {
        const { id, createdAt, author, isMine, isCard, about, content, under } = turn;
        const before = turns[index - 1];
        const day = dayOf(createdAt);
        const isNewDay = !before || dayOf(before.createdAt) !== day;
        const isContinued =
          !isNewDay &&
          !about &&
          !before.isCard &&
          !isCard &&
          before.author === author &&
          before.isMine === isMine &&
          Date.parse(createdAt) - Date.parse(before.createdAt) < GROUP_MS;
        return [
          isNewDay ? (
            <li
              key={day}
              className={cn(
                'self-center rounded-full bg-surface-muted px-3 py-1 text-tiny text-text-muted',
                index > 0 && 'mt-5',
              )}
            >
              {formatChatDay(day, locale)}
            </li>
          ) : null,
          <li
            key={id}
            className={cn('flex flex-col', isMine && 'items-end', isContinued ? 'mt-1' : 'mt-4')}
          >
            {isContinued ? null : (
              <p className="mb-1 max-w-full text-tiny break-words text-text-muted">
                {author}, <LocalTime value={createdAt} timeOnly />
                {about ? <span className="block">{about}</span> : null}
              </p>
            )}
            <div
              className={cn(
                'max-w-[min(65ch,90%)] min-w-0 rounded-xl px-4 py-3',
                isMine ? 'self-end bg-primary-soft' : 'self-start bg-surface-muted',
                isCard && 'w-md',
              )}
            >
              {content}
            </div>
            {under}
          </li>,
        ];
      })}
      {children}
    </ol>
  );
}

export function ChatText({ children }: { children: string }) {
  return (
    <p dir="auto" className="break-words whitespace-pre-line">
      {children}
    </p>
  );
}
