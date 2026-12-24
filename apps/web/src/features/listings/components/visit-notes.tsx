'use client';

import {
  MAX_RATING,
  VISIT_GROUPS,
  VISIT_ITEMS,
  type SavedHome,
  type Visit,
  type VisitItem,
  type VisitMark,
} from '@homes/shared';
import { ThumbsUp, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { FRAME, LIST_ROW, PANEL } from '@/components/common/frame';
import { EmptyState, LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatUsd } from '@/lib/utils';
import { useSavedHomes, useSaveVisit } from '../hooks';
import { ChoicePills } from './choice-pills';
import { HomeNote } from './home-note';

const GROUPS = ['outside', 'inside', 'systems'] as const satisfies (keyof typeof VISIT_GROUPS)[];
const RATINGS = Array.from({ length: MAX_RATING }, (_, index) => index + 1);
const MARKS = [
  {
    mark: 'good',
    Icon: ThumbsUp,
    pressed: 'aria-pressed:border-success aria-pressed:bg-success-soft aria-pressed:text-success',
  },
  {
    mark: 'problem',
    Icon: TriangleAlert,
    pressed: 'aria-pressed:border-danger aria-pressed:bg-danger-soft aria-pressed:text-danger',
  },
] as const satisfies { mark: VisitMark; Icon: typeof ThumbsUp; pressed: string }[];

/** Sổ ghi khi đi xem một nhà đã lưu, dùng trên điện thoại ngay tại nhà. */
export function VisitNotes({ id }: { id: string }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const saved = useSavedHomes();

  if (saved.isPending) {
    return (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-24" />
        <Skeleton className="h-72" />
      </LoadingState>
    );
  }
  if (saved.isError) {
    return <AccountError error={saved.error} onRetry={() => void saved.refetch()} />;
  }
  const home = saved.data.find((other) => other.id === id);
  if (!home) {
    return (
      <EmptyState
        title={t('visit.emptyTitle')}
        description={t('visit.emptyHint')}
        action={
          <Button asChild>
            <AppLink href={toPath(routes.savedHomes)}>{t('saved.title')}</AppLink>
          </Button>
        }
      />
    );
  }
  return <VisitForm home={home} />;
}

function VisitForm({ home }: { home: SavedHome }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const save = useSaveVisit(home.id);
  // Giữ ở đây để nút đổi ngay khi bấm, và lưu hỏng thì không mất điều đã bấm.
  const [visit, setVisit] = useState<Visit>({ rating: home.rating, checks: home.checks });
  const { rating, checks } = visit;
  const change = (next: Partial<Visit>) => {
    const changed = { ...visit, ...next };
    setVisit(changed);
    save.mutate(changed);
  };
  const seenCount = VISIT_ITEMS.filter((item) => checks[item]).length;

  let status = t('visit.progress', { count: seenCount, total: VISIT_ITEMS.length });
  if (save.isPaused) status = t('visit.offline');
  else if (save.isPending) status = t('note.saving');
  return (
    <>
      <div className={cn(PANEL, 'flex flex-col gap-4')}>
        <div>
          <AppLink
            href={toPath(routes.listing(home))}
            className="inline-flex min-h-11 items-center text-h3 font-semibold underline-offset-4 hover:underline"
          >
            {home.addressLine}
          </AppLink>
          <p className="text-text-muted">
            {formatUsd(home.priceUsd)}, {home.city}, {home.state}
          </p>
        </div>
        <ChoicePills
          name="rating"
          legend={t('visit.rating')}
          options={[
            ...RATINGS.map((value) => ({ value, label: value })),
            { value: null, label: t('visit.notRated') },
          ]}
          value={rating}
          onChange={(next) => change({ rating: next })}
        />
        <HomeNote home={home} />
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        {GROUPS.map((group) => (
          <section
            key={group}
            aria-labelledby={`visit-${group}`}
            // Mục dài nhất chiếm cả cột bên phải, hai mục kia xếp chồng bên trái.
            className={cn('flex flex-col gap-3', group === 'inside' && 'xl:row-span-2')}
          >
            <h2 id={`visit-${group}`} className="text-h3 font-semibold">
              {t(`visit.groups.${group}`)}
            </h2>
            <ul className={FRAME}>
              {VISIT_GROUPS[group].map((item) => (
                <CheckRow
                  key={item}
                  item={item}
                  value={checks[item]}
                  onChange={(mark) => change({ checks: { ...checks, [item]: mark } })}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="max-w-[65ch] text-small text-text-muted">{t('visit.disclaimer')}</p>
      <div className="sticky bottom-[var(--above-bottom-nav,1rem)] z-5 flex min-h-14 flex-wrap items-center justify-between gap-x-4 rounded-lg border border-border-strong bg-surface px-4 py-1 shadow-md">
        <p role="status" className="font-medium">
          {save.isError ? <span className="text-danger">{t('visit.failed')}</span> : status}
        </p>
        {save.isError ? (
          <Button variant="secondary" onClick={() => save.mutate(visit)}>
            {t('states.retry')}
          </Button>
        ) : null}
      </div>
    </>
  );
}

/** Bấm lại nút đang chọn là bỏ chọn. */
function CheckRow({
  item,
  value,
  onChange,
}: {
  item: VisitItem;
  value: VisitMark | undefined;
  onChange: (mark: VisitMark | undefined) => void;
}) {
  const { t } = useTranslation();
  const name = t(`visit.items.${item}`);
  return (
    <li
      className={cn(
        LIST_ROW,
        'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 sm:flex-nowrap',
      )}
    >
      <div className="min-w-0 max-sm:w-full">
        <p className="font-medium">{name}</p>
        <p className="text-small text-text-muted">{t(`visit.hints.${item}`)}</p>
      </div>
      <div role="group" aria-label={name} className="flex shrink-0 gap-2 max-sm:w-full">
        {MARKS.map(({ mark, Icon, pressed }) => (
          <Button
            key={mark}
            variant="secondary"
            aria-pressed={value === mark}
            className={cn('px-3 max-sm:flex-1', pressed)}
            onClick={() => onChange(value === mark ? undefined : mark)}
          >
            <Icon aria-hidden className="size-4" />
            {t(`visit.marks.${mark}`)}
          </Button>
        ))}
      </div>
    </li>
  );
}
