'use client';

import type { SavedHome } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { MAX_COMPARED, MIN_COMPARED, serializeCompared } from '../compare';

/** Ô chọn một nhà để so sánh, đặt dưới thẻ nhà. */
export function CompareCheckbox({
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
    <label className="inline-flex min-h-11 items-center gap-2 px-1 has-disabled:text-text-muted">
      <input
        type="checkbox"
        className="size-5 shrink-0"
        checked={isPicked}
        disabled={isFull}
        onChange={() =>
          onChange(isPicked ? picked.filter((id) => id !== home.id) : [...picked, home.id])
        }
      />
      <span>
        {t('compare.pick')} <span className="sr-only">{home.addressLine}</span>
      </span>
    </label>
  );
}

/** Thanh nổi khi đã chọn ít nhất một nhà. Nằm trên thanh menu dưới đáy của điện thoại. */
export function CompareBar({ picked, onClear }: { picked: string[]; onClear: () => void }) {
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
