'use client';

import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { AppLink } from './app-link';
import { LoadingState } from './state-views';

export function OverviewSkeleton() {
  const { t } = useTranslation();
  return (
    <LoadingState label={t('overview.loading')}>
      <Skeleton className="h-80 rounded-2xl" />
      <div className="grid gap-6 xl:grid-cols-2">
        <Skeleton className="h-96" />
        <Skeleton className="h-96" />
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
  /** Không còn việc gì chờ: mặt trời của trang chủ hiện lên, không cần nút. */
  isClear: boolean;
  action: { href: string; label: string };
  facts: Fact[];
}

const FACT = 'flex h-full flex-col gap-1 px-5 py-4 sm:px-8 sm:py-5';

function FactContent({ label, value, hint }: Fact) {
  return (
    <>
      <span className="text-small text-brand-muted">{label}</span>
      <span className="text-h1 font-medium">{value}</span>
      {hint ? <span className="text-small text-brand-muted">{hint}</span> : null}
    </>
  );
}

/** Đầu trang Overview: một câu nói việc quan trọng nhất và một nút, dưới là vài con số phụ. */
export function FocusBand({ headline, hint, isClear, action, facts }: Props) {
  return (
    <section className="on-brand overflow-clip rounded-2xl border border-brand-border/40">
      <div className="flex flex-col items-start gap-x-10 gap-y-6 p-5 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          {isClear ? (
            <span aria-hidden className="mb-5 block size-12 rounded-full bg-highlight" />
          ) : null}
          <h2 className="max-w-[24ch] font-display text-h1 font-light text-balance">{headline}</h2>
          {hint ? <p className="mt-3 max-w-[55ch] text-brand-muted">{hint}</p> : null}
        </div>
        {isClear ? null : (
          <Button asChild variant="highlight" size="lg" className="max-sm:w-full">
            <AppLink href={action.href}>{action.label}</AppLink>
          </Button>
        )}
      </div>
      <ul className="grid grid-cols-2 border-t border-brand-border/40 lg:grid-cols-4">
        {facts.map((fact) => (
          <li
            key={fact.label}
            className="border-brand-border/40 even:border-s max-lg:[&:nth-child(n+3)]:border-t lg:[&:nth-child(3)]:border-s"
          >
            {fact.href ? (
              <AppLink
                href={fact.href}
                className={cn(FACT, 'transition-colors -outline-offset-4 hover:bg-brand-fg/5')}
              >
                <FactContent {...fact} />
              </AppLink>
            ) : (
              <div className={FACT}>
                <FactContent {...fact} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
