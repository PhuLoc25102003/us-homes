'use client';

import type { HomeOpinion, HomeSet } from '@homes/shared';
import { CircleDashed, Heart, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LocalTime } from '@/components/common/local-time';
import { MessageItem, MessageList } from '@/components/common/message-list';
import { cn } from '@/lib/utils';
import { useHomeSets } from '../hooks';
import { MessageHome } from './message-parts';

const ANSWERS = {
  liked: { icon: Heart, className: 'font-medium text-primary' },
  passed: { icon: X, className: 'text-text-muted' },
  none: { icon: CircleDashed, className: 'text-text-muted' },
};

function Answer({ opinion }: { opinion: HomeOpinion }) {
  const { t } = useTranslation();
  const { icon: Icon, className } = ANSWERS[opinion ?? 'none'];
  return (
    <span className={cn('inline-flex items-center gap-2 text-small', className)}>
      <Icon aria-hidden className="size-5 shrink-0" />
      {t(`homeSet.answers.${opinion ?? 'none'}`)}
    </span>
  );
}

function HomeSetItem({ createdAt, openedAt, message, homes }: HomeSet) {
  const { t } = useTranslation();
  return (
    <MessageItem>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="text-h3 font-semibold">{t('homeSet.count', { count: homes.length })}</h3>
        <LocalTime value={createdAt} className="text-small text-text-muted" />
      </div>
      <p className="text-small text-text-muted">
        {t(openedAt ? 'homeSet.opened' : 'homeSet.notOpened')}
      </p>
      {message ? (
        <p dir="auto" className="max-w-[65ch] break-words whitespace-pre-line">
          {message}
        </p>
      ) : null}
      <ul className="divide-y divide-border">
        {homes.map(({ opinion, ...listing }) => (
          <li
            key={listing.id}
            className="flex flex-wrap items-center justify-between gap-x-4 py-1 max-sm:pb-3"
          >
            <MessageHome listing={listing} />
            <Answer opinion={opinion} />
          </li>
        ))}
      </ul>
    </MessageItem>
  );
}

/** Các bộ nhà đã gửi cho khách, và khách thích căn nào. */
export function HomeSets({ clientId }: { clientId: string }) {
  const { t } = useTranslation();
  return (
    <MessageList
      query={useHomeSets(clientId)}
      emptyTitle={t('homeSet.emptyTitle')}
      emptyHint={t('homeSet.emptyHint')}
      loadingLabel={t('states.loading')}
      moreLabel={t('homeSet.more')}
    >
      {(set) => <HomeSetItem key={set.id} {...set} />}
    </MessageList>
  );
}
