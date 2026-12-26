'use client';

import type { ClientTurn, Turn } from '@homes/shared';
import { ShieldQuestionMark } from 'lucide-react';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { ChatText, ChatTurns } from '@/components/common/chat-turns';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { scrollerOf } from '@/lib/use-stick-to-end';
import type { useClientTurns, useTurns } from '../hooks';
import { AskedHome, MessageTour } from './message-parts';

type AnyTurn = Turn | ClientTurn;
type Said<T extends AnyTurn> = Extract<T, { kind: 'said' }>;
type Homes<T extends AnyTurn> = Extract<T, { kind: 'homes' }>;

/** Bấm xem lời cũ hơn thì chỗ đang đọc đứng yên, không nhảy theo phần vừa chèn vào phía trên. */
function useKeepPlace(oldestId: string | undefined) {
  const button = useRef<HTMLButtonElement>(null);
  const fromEnd = useRef<{ frame: HTMLElement; distance: number } | null>(null);
  useLayoutEffect(() => {
    if (!fromEnd.current) return;
    const { frame, distance } = fromEnd.current;
    fromEnd.current = null;
    frame.scrollTop = frame.scrollHeight - distance;
  }, [oldestId]);
  const keep = () => {
    const frame = button.current && scrollerOf(button.current);
    if (frame) fromEnd.current = { frame, distance: frame.scrollHeight - frame.scrollTop };
  };
  return { button, keep };
}

interface Props<T extends AnyTurn> {
  query: Pick<
    ReturnType<typeof useTurns> | ReturnType<typeof useClientTurns>,
    'error' | 'isPending' | 'hasNextPage' | 'isFetchingNextPage'
  > & { fetchNextPage: () => unknown; refetch: () => unknown };
  /** Mới nhất trước, như API trả. */
  turns: T[] | undefined;
  /** Tên khách, khi người xem là nhân viên. Trống khi chính khách đang xem. */
  client?: string;
  /** Tên bên công ty, khi lời không kèm tên người viết. */
  staff: string;
  /** Địa chỉ theo mã của tin. Chỉ truyền khi cuộc này nói về nhiều căn. */
  addresses?: Map<string, string>;
  homes: (turn: Homes<T>) => ReactNode;
  /** Dưới một lời của công ty, như mail không đi được. */
  under?: (turn: Said<T>) => ReactNode;
  /** Buổi xem nhà, sau lời cuối. */
  children?: ReactNode;
}

/** Mọi thứ hai bên đã trao đổi, cũ trên mới dưới, ngăn theo ngày. Dùng cho cả hai phía. */
export function Timeline<T extends AnyTurn>({ turns, ...rest }: Props<T>) {
  const { t } = useTranslation();
  const { query } = rest;

  if (query.isPending) {
    return (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-28 w-4/5" />
        <Skeleton className="h-16 w-3/5 self-end" />
        <Skeleton className="h-16 w-1/2" />
      </LoadingState>
    );
  }
  if (!turns) {
    return (
      <AccountError
        error={query.error ?? new Error('No data')}
        onRetry={() => void query.refetch()}
      />
    );
  }
  return <Turns turns={turns} {...rest} />;
}

/** Tách riêng để việc giữ lời cuối bắt đầu khi danh sách đã có, không phải lúc còn đang tải. */
function Turns<T extends AnyTurn>({
  query,
  turns,
  client,
  staff,
  addresses,
  homes,
  under,
  children,
}: Props<T> & { turns: T[] }) {
  const { t } = useTranslation();
  const isStaff = client !== undefined;
  const isFromClient = (turn: AnyTurn) =>
    turn.kind === 'asked' || (turn.kind === 'said' && turn.fromClient);
  const { button, keep } = useKeepPlace(turns.at(-1)?.id);
  const ordered = [...turns].reverse();
  const nameOf = (turn: AnyTurn) => {
    if (isFromClient(turn)) return client ?? t('sent.you');
    if (turn.kind === 'asked') return '';
    return turn.senderName ?? staff;
  };
  return (
    <>
      {query.hasNextPage ? (
        <Button
          ref={button}
          variant="secondary"
          className="self-center"
          loading={query.isFetchingNextPage}
          onClick={() => {
            keep();
            void query.fetchNextPage();
          }}
        >
          {t('inbox.older')}
        </Button>
      ) : null}
      <ChatTurns
        turns={ordered.map((turn, index) => {
          const address =
            turn.kind !== 'asked' && ordered[index - 1]?.leadId !== turn.leadId
              ? addresses?.get(turn.leadId)
              : undefined;
          return {
            id: turn.id,
            createdAt: turn.createdAt,
            author: nameOf(turn),
            isMine: isFromClient(turn) !== isStaff,
            isCard: turn.kind !== 'said',
            about: address && t('inbox.about', { address }),
            content: <TurnBody turn={turn} isStaff={isStaff} homes={homes} />,
            under: turn.kind === 'said' ? under?.(turn as Said<T>) : null,
          };
        })}
      >
        {children}
      </ChatTurns>
    </>
  );
}

function TurnBody<T extends AnyTurn>({
  turn,
  isStaff,
  homes,
}: { turn: T; isStaff: boolean } & Pick<Props<T>, 'homes'>) {
  const { t } = useTranslation();
  if (turn.kind === 'homes') return homes(turn as Homes<T>);
  const message = turn.message ? <ChatText>{turn.message}</ChatText> : null;
  if (turn.kind === 'said') return message;
  return (
    <div className="flex flex-col gap-3">
      <AskedHome listing={turn.listing} />
      {message}
      <MessageTour {...turn} tour={null} isMine={!isStaff} />
      {!message && !turn.tourDate ? (
        <p className="text-text-muted">{t('inbox.noMessage')}</p>
      ) : null}
      {'isUnverified' in turn && turn.isUnverified ? (
        <p className="flex gap-2 text-small text-text-muted">
          <ShieldQuestionMark aria-hidden className="size-5 shrink-0" />
          {t('inbox.unverified')}
        </p>
      ) : null}
    </div>
  );
}
