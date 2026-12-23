'use client';

import type { SavedHome } from '@homes/shared';
import { Check, Plus } from 'lucide-react';
import Image from 'next/image';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { MAX_COMPARED, MIN_COMPARED, serializeCompared } from '../compare';

/** Chọn một nhà để so sánh, đặt ngay trên ảnh để chạm một cái là được. */
export function CompareToggle({
  home,
  picked,
  onChange,
}: {
  home: Pick<SavedHome, 'id' | 'addressLine'>;
  picked: string[];
  onChange: (picked: string[]) => void;
}) {
  const { t } = useTranslation();
  const isPicked = picked.includes(home.id);
  const isFull = !isPicked && picked.length >= MAX_COMPARED;
  return (
    <label className="relative inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-border-strong bg-surface pr-4 pl-3 font-medium outline-offset-2 outline-focus transition-colors hover:bg-surface-muted has-checked:border-primary has-checked:bg-primary has-checked:text-primary-fg has-disabled:cursor-not-allowed has-disabled:text-text-muted has-focus-visible:outline-3">
      <input
        type="checkbox"
        className="sr-only"
        checked={isPicked}
        disabled={isFull}
        onChange={() =>
          onChange(isPicked ? picked.filter((id) => id !== home.id) : [...picked, home.id])
        }
      />
      {isPicked ? (
        <Check aria-hidden className="size-5" />
      ) : (
        <Plus aria-hidden className="size-5" />
      )}
      <span>
        {t('compare.pick')} <span className="sr-only">{home.addressLine}</span>
      </span>
    </label>
  );
}

/** Thanh nổi khi đã chọn ít nhất một nhà. Nằm trên thanh menu dưới đáy của điện thoại. */
export function CompareBar({
  homes,
  picked,
  onClear,
}: {
  homes: Pick<SavedHome, 'id' | 'coverPhotoUrl'>[];
  picked: string[];
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const count = picked.length;
  let hint = t('compare.picked', { count });
  if (count < MIN_COMPARED) hint = t('compare.pickMore');
  if (count === MAX_COMPARED) hint = t('compare.full', { count });
  return (
    <div
      role="region"
      aria-label={t('compare.title')}
      hidden={count === 0}
      className="sticky bottom-[var(--above-bottom-nav,1rem)] z-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border-strong bg-surface p-3 pl-4 shadow-md [&[hidden]]:hidden"
    >
      <ul aria-hidden className="flex gap-1.5 max-sm:hidden">
        {homes.map(({ id, coverPhotoUrl }) => (
          <li
            key={id}
            className="relative aspect-[3/2] w-16 overflow-hidden rounded-md bg-surface-muted"
          >
            {coverPhotoUrl ? (
              <Image src={coverPhotoUrl} alt="" fill sizes="64px" className="object-cover" />
            ) : null}
          </li>
        ))}
      </ul>
      <p role="status" className="mr-auto font-medium">
        {count > 0 ? hint : null}
      </p>
      <Button variant="ghost" onClick={onClear}>
        {t('compare.clear')}
      </Button>
      {count >= MIN_COMPARED ? (
        <Button asChild>
          <AppLink href={serializeCompared(toPath(routes.compareHomes), { homes: picked })}>
            {t('compare.open')}
          </AppLink>
        </Button>
      ) : null}
    </div>
  );
}
