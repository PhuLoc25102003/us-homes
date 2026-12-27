'use client';

import { NOBODY, type Overview } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { FocusList, FocusRow } from '@/components/common/focus-band';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';

/** Khối đầu trang đứng cạnh biểu đồ, nên chỉ vừa chừng này người. */
const SHOWN = 4;

/**
 * Khách mua đang mở của từng người: đang chờ và đã liên hệ. Ai có nhiều khách chờ nhất đứng đầu. Nằm trong khối
 * tối đầu trang, chỉ quản lý thấy.
 */
export function Workload({ count, top }: NonNullable<Overview['agents']>) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const shown = top.slice(0, SHOWN);
  if (shown.length === 0) return null;
  const max = Math.max(1, ...shown.map(({ waiting, contacted }) => waiting + contacted));
  return (
    <FocusList
      title={t('overview.workload')}
      more={
        count > shown.length ? { href: toPath(routes.staff), label: t('overview.allStaff') } : null
      }
    >
      {shown.map(({ person, waiting, contacted }) => (
        <FocusRow
          key={person?.id ?? NOBODY}
          href={`${toPath(routes.inbox)}?agent=${encodeURIComponent(person?.id ?? NOBODY)}`}
          name={person?.name ?? t('overview.unassigned')}
          aside={
            <>
              <span className={cn(waiting > 0 && 'font-semibold text-highlight')}>
                {t('overview.waiting', { count: waiting })}
              </span>
              {` · ${t('overview.contacted', { count: contacted })}`}
            </>
          }
        >
          {/* Cùng một thước cho mọi người. Màu vàng là phần đang chờ, số ở trên đã nói rõ từng phần. */}
          <div aria-hidden className="mt-1.5 flex h-1.5 gap-0.5">
            {(
              [
                ['bg-highlight', waiting],
                ['bg-brand-border', contacted],
              ] as const
            ).map(([color, part]) =>
              part > 0 ? (
                <div
                  key={color}
                  className={cn('h-full rounded-full', color)}
                  style={{ width: `${(part / max) * 100}%` }}
                />
              ) : null,
            )}
          </div>
        </FocusRow>
      ))}
    </FocusList>
  );
}
