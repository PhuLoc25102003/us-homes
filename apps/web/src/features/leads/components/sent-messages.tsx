'use client';

import type { ClientThread } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { LocalTime } from '@/components/common/local-time';
import { MessageSplit } from '@/components/common/message-list';
import { Initials } from '@/components/common/person';
import { useClientThreads } from '../hooks';
import { ChatHead, ChatReply, ChatTimeline, useAgentName } from './client-chat';

function SentRow({ thread }: { thread: ClientThread }) {
  const { t } = useTranslation();
  const nameOf = useAgentName();
  const { lastAt, last, leads } = thread;
  const [newest] = leads;
  return (
    <span className="flex gap-3">
      <Initials name={nameOf(thread)} className="mt-0.5" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 truncate font-medium">{nameOf(thread)}</span>
          <LocalTime
            value={lastAt}
            dateOnly
            className="shrink-0 text-tiny whitespace-nowrap text-text-muted"
          />
        </span>
        {last.homes !== null ? (
          <span className="text-small font-medium text-primary">
            {t('sent.homes', { count: last.homes })}
          </span>
        ) : last.message ? (
          <span className="line-clamp-2 text-small break-words">
            {last.fromClient ? `${t('sent.you')}: ` : null}
            <bdi>{last.message}</bdi>
          </span>
        ) : null}
        {newest ? (
          <span className="truncate text-small text-text-muted">
            {newest.listing.addressLine}
            {leads.length > 1
              ? `, ${t('inbox.moreHomes', { count: leads.length - 1 })}`
              : `, ${newest.listing.city}`}
          </span>
        ) : null}
      </span>
    </span>
  );
}

/** Mỗi agent một cuộc trò chuyện, dù khách hỏi mấy căn. Vừa có lời mới thì lên đầu. */
export function SentMessages() {
  const { t } = useTranslation();
  return (
    <MessageSplit
      query={useClientThreads()}
      idsOf={({ id, leads }) => [...leads.map((lead) => lead.id), id]}
      nameOf={useAgentName()}
      row={(thread) => <SentRow thread={thread} />}
      head={(thread) => <ChatHead thread={thread} />}
      foot={(thread) => <ChatReply thread={thread} />}
      emptyTitle={t('sent.emptyTitle')}
      emptyHint={t('sent.emptyHint')}
    >
      {(thread) => <ChatTimeline thread={thread} />}
    </MessageSplit>
  );
}
