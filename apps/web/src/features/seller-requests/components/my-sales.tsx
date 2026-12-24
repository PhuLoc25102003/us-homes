'use client';

import type { MySale } from '@homes/shared';
import { ChartNoAxesColumn, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Conversation } from '@/components/common/conversation';
import { LocalTime } from '@/components/common/local-time';
import { MessageComposer } from '@/components/common/message-composer';
import { MessageSplit } from '@/components/common/message-list';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useMySales, useWriteAsOwner } from '../hooks';

const isOnMarket = ({ home }: MySale) => home?.status === 'active' || home?.status === 'pending';

/** Nhà đang tới bước nào, nói thành một câu ngắn. */
function useStage() {
  const { t } = useTranslation();
  return (sale: MySale): string => {
    if (sale.home) {
      return isOnMarket(sale) ? t('mySale.steps.listed') : t(`listing.status.${sale.home.status}`);
    }
    return sale.agentName
      ? t('mySale.steps.agent', { name: sale.agentName })
      : t('mySale.steps.received');
  };
}

function SaleRow({ sale }: { sale: MySale }) {
  const { t } = useTranslation();
  const stageOf = useStage();
  const [last] = sale.replies;
  return (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate font-medium">{sale.address}</span>
        <LocalTime
          value={last?.createdAt ?? sale.createdAt}
          dateOnly
          className="shrink-0 text-tiny whitespace-nowrap text-text-muted"
        />
      </span>
      <span className="truncate text-small text-text-muted">{stageOf(sale)}</span>
      {last ? (
        <span className="line-clamp-2 text-small break-words">
          {last.fromClient ? `${t('sent.you')}: ` : null}
          <bdi>{last.message}</bdi>
        </span>
      ) : null}
    </>
  );
}

/** Ba bước từ lúc gửi yêu cầu tới lúc nhà lên trang. Bước đã xong có dấu tích và chữ đậm. */
function SaleSteps({ sale }: { sale: MySale }) {
  const { t } = useTranslation();
  const stageOf = useStage();
  const { agentName, home } = sale;
  const steps = [
    { key: 'received', isDone: true, text: t('mySale.steps.received') },
    {
      key: 'agent',
      isDone: agentName !== null || home !== null,
      text: agentName ? t('mySale.steps.agent', { name: agentName }) : t('mySale.steps.agentNext'),
    },
    { key: 'home', isDone: home !== null, text: home ? stageOf(sale) : t('mySale.steps.homeNext') },
  ];
  return (
    <ol aria-label={t('mySale.steps.label')} className="mt-2 hidden w-full grid-cols-3 sm:grid">
      {steps.map(({ key, isDone, text }, index) => (
        <li key={key} className="flex min-w-0 flex-col gap-2">
          <span aria-hidden className="flex items-center">
            <span
              className={cn(
                'grid size-7 shrink-0 place-items-center rounded-full border text-small',
                isDone
                  ? 'border-primary bg-primary text-primary-fg'
                  : 'border-border-strong text-text-muted',
              )}
            >
              {isDone ? <Check className="size-4" /> : index + 1}
            </span>
            {index < steps.length - 1 ? (
              <span
                className={cn('h-px flex-1', steps[index + 1]?.isDone ? 'bg-primary' : 'bg-border')}
              />
            ) : null}
          </span>
          <span
            className={cn(
              'pe-3 text-small break-words',
              isDone ? 'font-medium' : 'text-text-muted',
            )}
          >
            {text}
            {isDone ? <span className="sr-only">{` (${t('mySale.steps.done')})`}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

function SaleHead({ sale }: { sale: MySale }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const stageOf = useStage();
  const { id, address, agentName, brokerageName, home } = sale;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-2">
      <div className="min-w-0">
        <h2 className="text-h2 font-semibold break-words">{address}</h2>
        <p className="text-small text-text-muted">
          {agentName ? `${agentName}, ${brokerageName}` : brokerageName}
        </p>
        {/* Điện thoại chỉ nói bước hiện tại, nhường chỗ cho lời nhắn. */}
        <p className="text-small font-medium sm:hidden">{stageOf(sale)}</p>
      </div>
      {home ? (
        <Button asChild variant="secondary">
          <AppLink href={toPath(routes.saleReport(id))}>
            <ChartNoAxesColumn aria-hidden className="size-5" />
            {t('mySale.numbers')}
          </AppLink>
        </Button>
      ) : null}
      <SaleSteps sale={sale} />
    </div>
  );
}

function WriteToAgent({ sale }: { sale: MySale }) {
  const { t } = useTranslation();
  return (
    <MessageComposer
      threadId={sale.id}
      label={t('sent.yourMessage')}
      send={useWriteAsOwner(sale)}
    />
  );
}

/** Mỗi căn nhà muốn bán là một cuộc trò chuyện với agent, kèm nhà đang tới bước nào. */
export function MySales() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  return (
    <MessageSplit
      query={useMySales()}
      nameOf={({ address }) => address}
      row={(sale) => <SaleRow sale={sale} />}
      head={(sale) => <SaleHead sale={sale} />}
      foot={(sale) => <WriteToAgent sale={sale} />}
      loadingLabel={t('mySale.loading')}
      moreLabel={t('mySale.more')}
      emptyTitle={t('mySale.emptyTitle')}
      emptyHint={t('mySale.emptyHint')}
      emptyAction={
        <Button asChild>
          <AppLink href={toPath(routes.sell)}>{t('sell.submit')}</AppLink>
        </Button>
      }
    >
      {(sale) => <Conversation {...sale} noMessage={t('mySale.asked')} isFollowed />}
    </MessageSplit>
  );
}
