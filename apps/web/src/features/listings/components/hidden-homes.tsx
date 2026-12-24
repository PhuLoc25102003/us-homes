'use client';

import { EyeOff } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FRAME, LIST_ROW } from '@/components/common/frame';
import { ErrorState, LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatUsd } from '@/lib/utils';
import { useHomesById } from '../hooks';
import { hiddenHomes } from '../local-homes';

/** Mỗi nhà là một lần gọi API, nên chỉ đọc từng ít một. */
const STEP = 10;

function HiddenList({ ids }: { ids: string[] }) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(STEP);
  const { homes, goneCount, isPending, isError, refetch } = useHomesById(ids.slice(0, shown));
  return (
    <div className="flex flex-col gap-4">
      {homes.length > 0 ? (
        <ul className={cn(FRAME, 'w-full')}>
          {homes.map(({ id, addressLine, city, state, priceUsd, coverPhotoUrl }) => (
            <li
              key={id}
              className={cn(LIST_ROW, 'flex flex-wrap items-center gap-x-4 gap-y-2 py-3')}
            >
              <span className="relative h-14 w-20 shrink-0 overflow-hidden rounded-md bg-surface-muted">
                {coverPhotoUrl ? (
                  <Image src={coverPhotoUrl} alt="" fill sizes="80px" className="object-cover" />
                ) : null}
              </span>
              <span className="min-w-0 flex-1 basis-40">
                <span className="block font-medium break-words">{addressLine}</span>
                <span className="block text-small text-text-muted">
                  {city}, {state}
                </span>
                <span className="block text-small">{formatUsd(priceUsd)}</span>
              </span>
              <Button variant="secondary" onClick={() => hiddenHomes.remove(id)}>
                {t('hidden.restore')}
                <span className="sr-only"> {addressLine}</span>
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {isPending ? (
        <LoadingState label={t('states.loading')}>
          <Skeleton className="h-20" />
        </LoadingState>
      ) : null}
      {isError ? (
        <ErrorState title={t('errors.title')} description={t('errors.hint')} onRetry={refetch} />
      ) : null}
      {goneCount > 0 ? (
        <p className="text-small text-text-muted">{t('hidden.gone', { count: goneCount })}</p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        {ids.length > shown ? (
          <Button variant="secondary" onClick={() => setShown(shown + STEP)}>
            {t('hidden.moreHomes')}
          </Button>
        ) : null}
        {ids.length > 1 ? (
          <Button variant="ghost" onClick={hiddenHomes.clear}>
            {t('hidden.restoreAll')}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/** Nút mở danh sách mọi nhà đã ẩn trên máy này, để cho hiện lại. Chưa ẩn căn nào thì không có gì. */
export function HiddenHomes() {
  const { t } = useTranslation();
  const ids = hiddenHomes.useIds();
  if (ids.length === 0) return null;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" className="-mx-3 px-3">
          <EyeOff aria-hidden className="size-4" />
          {t('hidden.show', { count: ids.length })}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogTitle className="font-display text-h1 font-light">{t('hidden.title')}</DialogTitle>
        <DialogDescription className="mt-2 mb-6 text-text-muted">
          {t('hidden.hint')}
        </DialogDescription>
        <HiddenList ids={ids} />
      </DialogContent>
    </Dialog>
  );
}
