'use client';

import type { HomeOffer, HomeOpinion } from '@homes/shared';
import { Heart, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppLink } from '@/components/common/app-link';
import { PageHeading } from '@/components/common/page-heading';
import { EmptyState, ErrorState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useHomeOffer, useHomeOpinion } from '../hooks';
import { ListingCard } from './listing-card';
import { INNER_CARD, ListingGrid, ListingGridSkeleton, ListingWithActions } from './listing-grid';

const CHOICES = [
  { value: 'liked', icon: Heart, chosen: 'border-primary bg-primary-soft text-primary' },
  { value: 'passed', icon: X, chosen: 'bg-surface-muted' },
] as const;

/** Bấm lại lần nữa là rút câu trả lời. */
function Opinion({ token, home }: { token: string; home: HomeOffer['homes'][number] }) {
  const { t } = useTranslation();
  const opinion = useHomeOpinion(token, home.id);
  const choose = (next: HomeOpinion) =>
    opinion.mutate(
      { next: next === home.opinion ? null : next, previous: home.opinion },
      { onError: () => toast.error(t('forYou.failed')) },
    );
  return (
    <div
      role="group"
      aria-label={t('forYou.about', { address: home.addressLine })}
      className="flex flex-wrap gap-2 *:flex-auto"
    >
      {CHOICES.map(({ value, icon: Icon, chosen }) => {
        const isChosen = home.opinion === value;
        return (
          <Button
            key={value}
            variant="secondary"
            aria-pressed={isChosen}
            className={cn(isChosen && chosen)}
            onClick={() => choose(value)}
          >
            <Icon
              aria-hidden
              className={cn('size-5', isChosen && value === 'liked' && 'fill-current')}
            />
            {t(`forYou.${value}`)}
          </Button>
        );
      })}
    </div>
  );
}

/** Khách mở từ link agent gửi: xem vài căn được chọn riêng và nói thích căn nào, không cần tài khoản. */
export function HomesForYou({ token }: { token: string }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const offer = useHomeOffer(token);

  let content;
  if (offer.isPending) {
    content = <ListingGridSkeleton count={3} />;
  } else if (offer.isLinkInvalid) {
    content = (
      <EmptyState
        title={t('myVisit.invalidTitle')}
        description={t('forYou.invalidHint')}
        action={
          <Button asChild variant="secondary">
            <AppLink href={toPath(routes.homes)}>{t('saved.browse')}</AppLink>
          </Button>
        }
      />
    );
  } else if (!offer.data) {
    content = (
      <ErrorState
        title={t('errors.title')}
        description={t('errors.hint')}
        onRetry={() => void offer.refetch()}
      />
    );
  } else {
    const { agentName, message, homes } = offer.data;
    const answered = homes.filter((home) => home.opinion !== null).length;
    content = (
      <>
        {message ? (
          <figure className="max-w-[65ch] border-s-2 border-primary ps-4">
            <blockquote dir="auto" className="break-words whitespace-pre-line">
              {message}
            </blockquote>
            {agentName ? (
              <figcaption className="mt-2 text-small text-text-muted">{agentName}</figcaption>
            ) : null}
          </figure>
        ) : null}
        <p role="status" className="text-text-muted">
          {answered === homes.length
            ? t('forYou.done')
            : t('forYou.progress', { answered, total: homes.length })}
        </p>
        <ListingGrid>
          {homes.map((home, index) => (
            <ListingWithActions
              key={home.id}
              card={
                <ListingCard
                  listing={home}
                  priority={index === 0}
                  canSave={false}
                  className={INNER_CARD}
                />
              }
            >
              <Opinion token={token} home={home} />
            </ListingWithActions>
          ))}
        </ListingGrid>
      </>
    );
  }
  const agentName = offer.data?.agentName;
  return (
    <>
      <PageHeading
        title={agentName ? t('forYou.titleBy', { name: agentName }) : t('forYou.title')}
        intro={offer.data ? t('forYou.intro') : undefined}
      />
      {content}
    </>
  );
}
