'use client';

import type { ClientThread } from '@homes/shared';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageComposer } from '@/components/common/message-composer';
import { whenNear } from '@/lib/when-near';
import { useAnswerVisit, useClientTurns, useMarkSeen, useWriteBack } from '../hooks';
import { AboutHome, useAboutHome } from './about-home';
import { ReceivedHomes } from './offered-homes';
import { Timeline } from './timeline';
import { VisitAnswer } from './visit-answer';
import { VisitCards } from './visit-cards';

/** Người ở đầu bên kia. Chưa biết tên agent thì là công ty. */
export function useAgentName() {
  const { t } = useTranslation();
  return ({ agentName, brokerageName }: Pick<ClientThread, 'agentName' | 'brokerageName'>) =>
    agentName ?? brokerageName ?? t('sent.agent');
}

interface Props {
  thread: ClientThread;
  /** Mã trong link, khi khách không đăng nhập. */
  token?: string;
}

export function ChatHead({ thread }: Props) {
  const nameOf = useAgentName();
  const { agentName, brokerageName } = thread;
  return (
    <>
      <h2 className="text-h3 font-semibold break-words">{nameOf(thread)}</h2>
      {agentName && brokerageName ? (
        <p className="text-small text-text-muted">{brokerageName}</p>
      ) : null}
    </>
  );
}

/** Báo một lần cho mỗi lời mới, khi cuộc này thật sự hiện trên màn hình của khách. */
function useSeen({ thread, token }: Props, newestId: string | undefined) {
  const mark = useRef<HTMLSpanElement>(null);
  const { mutate } = useMarkSeen(thread.id, token);
  useEffect(() => {
    if (!newestId || !mark.current) return;
    const node = mark.current;
    let isDone = false;
    let isOnScreen = false;
    const tell = () => {
      if (isDone || !isOnScreen || document.visibilityState !== 'visible') return;
      isDone = true;
      mutate();
    };
    const stop = whenNear(node, '0px', () => {
      isOnScreen = true;
      tell();
    });
    document.addEventListener('visibilitychange', tell);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', tell);
    };
  }, [newestId, mutate]);
  return mark;
}

function Answer({ lead, thread, token }: Props & { lead: ClientThread['leads'][number] }) {
  const answer = useAnswerVisit(lead.id, token);
  const [openedAt] = useState(() => Date.now());
  const { listing, tour } = lead;
  if (!tour || listing.isRemoved || Date.parse(tour.startsAt) <= openedAt) return null;
  return (
    <VisitAnswer visit={{ ...tour, listing, agentName: thread.agentName }} reply={answer} inList />
  );
}

/** Lời hai bên, nhà agent gửi và buổi xem nhà, nhìn từ phía khách. */
export function ChatTimeline({ thread, token }: Props) {
  const nameOf = useAgentName();
  const query = useClientTurns(thread.id, token);
  const turns = query.data?.pages.flatMap(({ data }) => data);
  const mark = useSeen({ thread, token }, turns?.[0]?.id);
  const { leads } = thread;
  return (
    <>
      <Timeline
        query={query}
        turns={turns}
        staff={nameOf(thread)}
        addresses={
          leads.length > 1
            ? new Map(leads.map(({ id, listing }) => [id, listing.addressLine]))
            : undefined
        }
        homes={(set) => <ReceivedHomes chat={{ threadId: thread.id, token }} set={set} />}
      >
        <VisitCards
          leads={leads}
          isMine
          answer={(lead) => <Answer lead={lead} thread={thread} token={token} />}
        />
      </Timeline>
      <span ref={mark} aria-hidden className="absolute start-0 top-0 size-px" />
    </>
  );
}

export function ChatReply({ thread, token }: Props) {
  const { t } = useTranslation();
  const query = useClientTurns(thread.id, token);
  const about = useAboutHome(thread.leads, query.data?.pages[0]?.data[0]?.leadId);
  return (
    <MessageComposer
      threadId={thread.id}
      label={t('sent.yourMessage')}
      before={<AboutHome {...about} />}
      send={useWriteBack(thread.id, about.lead.id, token)}
    />
  );
}
