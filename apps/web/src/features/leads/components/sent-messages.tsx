'use client';

import type { SentMessage as Sent } from '@homes/shared';
import { Send } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { LocalTime } from '@/components/common/local-time';
import { MessageSplit } from '@/components/common/message-list';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAnswerVisit, useReceivedHomes, useSentMessages, useWriteBack } from '../hooks';
import { lastTurnAt } from '../queries';
import { Conversation } from './conversation';
import { MessageHome, MessageTour } from './message-parts';
import { ReceivedHomes } from './offered-homes';
import { VisitAnswer } from './visit-answer';

/** Người ở đầu bên kia. Chưa biết tên agent thì là công ty. */
function useNameOf() {
  const { t } = useTranslation();
  return ({ agentName, brokerageName }: Sent) => agentName ?? brokerageName ?? t('sent.agent');
}

function SentRow({ sent }: { sent: Sent }) {
  const { t } = useTranslation();
  const nameOf = useNameOf();
  const { listing, message, lastHomes, replies } = sent;
  const at = lastTurnAt(sent);
  const [last] = replies;
  const isMine = last ? last.fromClient : true;
  const text = last ? last.message : message;
  return (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate font-medium">{nameOf(sent)}</span>
        <LocalTime
          value={at}
          dateOnly
          className="shrink-0 text-tiny whitespace-nowrap text-text-muted"
        />
      </span>
      <span className="truncate text-small text-text-muted">
        {`${listing.addressLine}, ${listing.city}`}
      </span>
      {lastHomes?.at === at ? (
        <span className="text-small font-medium text-primary">
          {t('sent.homes', { count: lastHomes.count })}
        </span>
      ) : text ? (
        <span className="line-clamp-2 text-small break-words">
          {isMine ? `${t('sent.you')}: ` : null}
          <bdi>{text}</bdi>
        </span>
      ) : null}
    </>
  );
}

function WriteBack({ sent }: { sent: Sent }) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useState('');
  const send = useWriteBack(sent);
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        send.mutate(text.trim(), { onSuccess: () => setText('') });
      }}
    >
      <FieldError>{send.isError ? t('sent.failed') : null}</FieldError>
      <div className="flex items-end gap-2">
        <label htmlFor={id} className="sr-only">
          {t('sent.yourMessage')}
        </label>
        {/* Cao dần theo chữ, tới một mức thì cuộn bên trong. */}
        <Textarea
          id={id}
          rows={1}
          maxLength={3000}
          placeholder={t('sent.yourMessage')}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="field-sizing-content max-h-40 resize-none"
        />
        <Button type="submit" loading={send.isPending} disabled={!text.trim()}>
          <Send aria-hidden className="size-5 rtl:-scale-x-100" />
          {t('sent.send')}
        </Button>
      </div>
    </form>
  );
}

/** Lời hai bên, xen các lần agent gửi nhà theo đúng thứ tự thời gian. */
function Thread({ sent }: { sent: Sent }) {
  const { t } = useTranslation();
  const homes = useReceivedHomes(sent);
  const sets = homes.data?.pages.flatMap(({ data }) => data) ?? [];
  return (
    <>
      {homes.hasNextPage ? (
        <Button
          variant="secondary"
          className="self-center"
          loading={homes.isFetchingNextPage}
          onClick={() => void homes.fetchNextPage()}
        >
          {t('homeSet.more')}
        </Button>
      ) : null}
      <Conversation
        {...sent}
        isFollowed
        visit={<SentVisit sent={sent} />}
        extras={sets.map((set) => ({
          id: set.id,
          createdAt: set.createdAt,
          author: sent.agentName ?? sent.brokerageName ?? t('sent.agent'),
          content: <ReceivedHomes messageId={sent.id} set={set} />,
        }))}
      />
      {homes.isLoading ? (
        <LoadingState label={t('states.loading')}>
          <Skeleton className="h-28" />
        </LoadingState>
      ) : null}
      {homes.error && !homes.data ? (
        <AccountError error={homes.error} onRetry={() => void homes.refetch()} />
      ) : null}
    </>
  );
}

function SentHead({ sent }: { sent: Sent }) {
  const nameOf = useNameOf();
  const { listing, agentName, brokerageName } = sent;
  return (
    <>
      <h2 className="text-h2 font-semibold break-words">{nameOf(sent)}</h2>
      {agentName && brokerageName ? (
        <p className="text-small text-text-muted">{brokerageName}</p>
      ) : null}
      <MessageHome listing={listing} />
    </>
  );
}

function SentVisit({ sent }: { sent: Sent }) {
  const { listing, tour, agentName } = sent;
  const answer = useAnswerVisit(sent.id);
  const [openedAt] = useState(() => Date.now());
  const canAnswer = tour && !listing.isRemoved && Date.parse(tour.startsAt) > openedAt;
  return (
    <>
      <MessageTour {...sent} isMine />
      {canAnswer ? (
        <VisitAnswer visit={{ ...tour, listing, agentName }} reply={answer} inList />
      ) : null}
    </>
  );
}

/** Mỗi tin đã gửi là một cuộc trò chuyện với agent của căn nhà đó, vừa có lời mới thì lên đầu. */
export function SentMessages() {
  const { t } = useTranslation();
  const nameOf = useNameOf();
  return (
    <MessageSplit
      query={useSentMessages()}
      nameOf={nameOf}
      row={(sent) => <SentRow sent={sent} />}
      head={(sent) => <SentHead sent={sent} />}
      foot={(sent) => <WriteBack sent={sent} />}
      emptyTitle={t('sent.emptyTitle')}
      emptyHint={t('sent.emptyHint')}
    >
      {(sent) => <Thread sent={sent} />}
    </MessageSplit>
  );
}
