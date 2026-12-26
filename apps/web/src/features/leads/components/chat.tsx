'use client';

import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { MessagePane } from '@/components/common/message-list';
import { PageHeading } from '@/components/common/page-heading';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CHAT_LINK_DAYS } from '@homes/shared';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useChat } from '../hooks';
import { ChatHead, ChatReply, ChatTimeline, useAgentName } from './client-chat';

/** Khách vãng lai nói tiếp với agent bằng link trong mail, không cần tài khoản. */
export function Chat({ token }: { token: string }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const nameOf = useAgentName();
  const chat = useChat(token);

  let content;
  if (chat.isPending) {
    content = (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-96" />
      </LoadingState>
    );
  } else if (chat.isLinkInvalid) {
    content = (
      <EmptyState
        title={t('myVisit.invalidTitle')}
        description={t('chat.invalidHint', { days: CHAT_LINK_DAYS })}
        action={
          <Button asChild variant="secondary">
            <AppLink href={toPath(routes.sentMessages)}>{t('chat.logIn')}</AppLink>
          </Button>
        }
      />
    );
  } else if (!chat.data) {
    content = (
      <ErrorState
        title={t('errors.title')}
        description={t('errors.hint')}
        onRetry={() => void chat.refetch()}
      />
    );
  } else {
    const thread = chat.data;
    content = (
      <>
        <MessagePane
          label={nameOf(thread)}
          head={<ChatHead thread={thread} />}
          foot={<ChatReply thread={thread} token={token} />}
          className="h-[max(28rem,calc(100dvh-16rem))]"
        >
          <ChatTimeline thread={thread} token={token} />
        </MessagePane>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className="max-w-[65ch] text-small text-text-muted">
            {t('chat.keep', { days: CHAT_LINK_DAYS })}
          </p>
          <Button asChild variant="secondary">
            <AppLink href={toPath(routes.signup)}>{t('chat.signUp')}</AppLink>
          </Button>
        </div>
      </>
    );
  }
  return (
    <>
      <PageHeading title={t('chat.title')} />
      {content}
    </>
  );
}
