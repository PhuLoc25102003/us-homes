'use client';

import type { PageMeta } from '@homes/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { pageNumbers } from '@/lib/page-numbers';
import { formatNumber } from '@/lib/utils';

/** Chân danh sách: đang xem mục nào trên tổng số, và các số trang nếu có hơn một trang. */
export function Pagination({
  meta: { page, limit, total },
  onPage,
}: {
  meta: PageMeta;
  onPage: (page: number) => void;
}) {
  const { t } = useTranslation();
  const last = Math.max(1, Math.ceil(total / limit));
  // Không dùng `disabled`: nút vừa bấm mà bị khoá thì bàn phím mất chỗ đứng.
  const step = (to: number, label: string, Icon: typeof ChevronLeft) => {
    const isOff = to < 1 || to > last;
    return (
      <Button
        variant="ghost"
        size="icon"
        aria-label={label}
        aria-disabled={isOff || undefined}
        onClick={isOff ? undefined : () => onPage(to)}
        className="aria-disabled:cursor-default aria-disabled:opacity-40"
      >
        <Icon aria-hidden className="size-5" />
      </Button>
    );
  };
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <p role="status" className="text-small text-text-muted">
        {t('list.range', {
          from: formatNumber((page - 1) * limit + 1),
          to: formatNumber(Math.min(page * limit, total)),
          total: formatNumber(total),
        })}
      </p>
      {last > 1 ? (
        <nav aria-label={t('list.pages')} className="flex items-center gap-1 max-sm:-mr-3">
          {step(page - 1, t('list.previous'), ChevronLeft)}
          <span aria-hidden className="px-1 text-small tabular-nums sm:hidden">
            {`${page} / ${last}`}
          </span>
          {pageNumbers(page, last).map((number, index) =>
            number === null ? (
              <span key={`gap-${index}`} aria-hidden className="w-6 text-center max-sm:hidden">
                …
              </span>
            ) : (
              <Button
                key={number}
                variant="ghost"
                size="icon"
                aria-label={t('list.page', { page: number })}
                aria-current={number === page ? 'page' : undefined}
                onClick={() => onPage(number)}
                className="tabular-nums aria-[current=page]:bg-primary-soft aria-[current=page]:text-primary max-sm:hidden"
              >
                {number}
              </Button>
            ),
          )}
          {step(page + 1, t('list.next'), ChevronRight)}
        </nav>
      ) : null}
    </div>
  );
}
