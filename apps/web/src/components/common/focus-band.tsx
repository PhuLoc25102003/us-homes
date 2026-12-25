'use client';

import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { AppLink } from './app-link';
import { FRAME } from './frame';
import { LoadingState } from './state-views';

export function OverviewSkeleton() {
  const { t } = useTranslation();
  return (
    <LoadingState label={t('overview.loading')}>
      <div className="grid gap-6 xl:grid-cols-[5fr_7fr]">
        <Skeleton className="h-96 rounded-2xl" />
        <Skeleton className="h-96" />
      </div>
      <Skeleton className="h-28" />
      <div className="grid gap-6 xl:grid-cols-[5fr_7fr]">
        <Skeleton className="h-80" />
        <Skeleton className="h-80" />
      </div>
    </LoadingState>
  );
}

interface Fact {
  label: string;
  value: string | number;
  hint?: string;
  /** Mở đúng danh sách mà con số đếm. */
  href?: string;
}

interface Props {
  /** Việc cần làm ngay, nói thành câu. */
  headline: string;
  hint?: string;
  /** Trống khi không còn việc gì để mở. */
  action?: { href: string; label: string } | null;
  /** Câu trên gồm những phần nào, ví dụ người mua và chủ nhà. */
  parts?: Fact[];
  /** Đã xong bao nhiêu trên tổng số. */
  progress?: { done: number; total: number; label: string };
  /** Con số để theo dõi, không phải việc cần làm. */
  facts: Fact[];
  /** Biểu đồ chính của trang, đứng cạnh câu mở đầu. */
  chart: ReactNode;
}

/** Một con số. Có `href` thì cả ô là link. `isOnBrand`: nằm trên nền tối. */
function FactCell({
  label,
  value,
  hint,
  href,
  className,
  isOnBrand = false,
}: Fact & { className: string; isOnBrand?: boolean }) {
  const muted = cn('text-small', isOnBrand ? 'text-brand-muted' : 'text-text-muted');
  const content = (
    <>
      <span className={muted}>{label}</span>
      <span className="text-h1 font-semibold tracking-tight">{value}</span>
      {hint ? <span className={muted}>{hint}</span> : null}
    </>
  );
  const box = cn('flex h-full flex-col gap-1', className);
  return href ? (
    <AppLink
      href={href}
      className={cn(
        box,
        'transition-colors -outline-offset-4',
        isOnBrand ? 'hover:bg-brand-fg/5' : 'hover:bg-surface-muted',
      )}
    >
      {content}
    </AppLink>
  ) : (
    <div className={box}>{content}</div>
  );
}

/**
 * Đầu trang Overview: việc quan trọng nhất nói thành câu trên nền tối, biểu đồ chính ngay bên cạnh, rồi một
 * hàng số để theo dõi.
 */
export function FocusBand({ headline, hint, action, parts, progress, facts, chart }: Props) {
  return (
    <>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section className="on-brand flex flex-col overflow-clip rounded-2xl">
          <div className="flex flex-1 flex-col items-start p-5 sm:p-8">
            <h2 className="max-w-[18ch] font-display text-city font-light text-balance">
              {headline}
            </h2>
            {hint ? <p className="mt-3 max-w-[50ch] text-brand-muted">{hint}</p> : null}
            {progress ? (
              <div className="mt-6 w-full max-w-md">
                <p className="text-small">{progress.label}</p>
                <div aria-hidden className="mt-2 h-2 rounded-full bg-brand-fg/15">
                  <div
                    className="h-full rounded-full bg-highlight"
                    style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }}
                  />
                </div>
              </div>
            ) : null}
            {action ? (
              <div className="mt-auto pt-6 max-sm:w-full">
                <Button asChild variant="highlight" size="lg" className="max-sm:w-full">
                  <AppLink href={action.href}>{action.label}</AppLink>
                </Button>
              </div>
            ) : null}
          </div>
          {parts ? (
            <ul className="grid grid-cols-2 border-t border-brand-border/40">
              {parts.map((part) => (
                <li key={part.label} className="border-brand-border/40 even:border-s">
                  <FactCell {...part} isOnBrand className="px-5 py-4 sm:px-8" />
                </li>
              ))}
            </ul>
          ) : null}
        </section>
        {chart}
      </div>
      <ul className={cn(FRAME, 'grid grid-cols-2 lg:grid-cols-4')}>
        {facts.map((fact) => (
          <li
            key={fact.label}
            className="border-border even:border-s max-lg:[&:nth-child(n+3)]:border-t lg:[&:nth-child(3)]:border-s"
          >
            <FactCell {...fact} className="px-4 py-4 sm:px-5" />
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * Phần dưới của Overview: việc và danh sách bên hẹp, biểu đồ bên rộng, thẳng mép với `FocusBand`. Mỗi bên tự
 * xếp chồng nên không có lỗ trống; bên nào không có gì thì bên kia rộng cả hàng.
 */
export function OverviewColumns({ lists, charts }: { lists: ReactNode; charts: ReactNode }) {
  return (
    <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
      <div className="flex min-w-0 flex-col gap-6 empty:hidden xl:flex-[5]">{lists}</div>
      <div className="flex min-w-0 flex-col gap-6 empty:hidden xl:flex-[7]">{charts}</div>
    </div>
  );
}
