import type { ReactNode } from 'react';
import { AppLink } from '@/components/common/app-link';
import { cn } from '@/lib/utils';
import { ScrollRow } from './scroll-row';

interface Props {
  label: string;
  tabs: { href: string; label: string; isCurrent: boolean; badge?: ReactNode }[];
}

/** Công tắc giữa hai, ba danh sách của cùng một trang. Menu giữa các trang là `AccountNav`. Màn hẹp mà chữ dài thì vuốt ngang. */
export function TabNav({ label, tabs }: Props) {
  return (
    <nav aria-label={label} className="max-w-full min-w-0 self-start max-sm:self-stretch">
      <ScrollRow frameClassName="bg-surface-muted" edgeClassName="from-surface-muted">
        {tabs.map((tab) => (
          <AppLink
            key={tab.href}
            href={tab.href}
            aria-current={tab.isCurrent ? 'page' : undefined}
            className={cn(
              'inline-flex min-h-11 flex-auto shrink-0 items-center justify-center gap-2 rounded-full px-5 whitespace-nowrap transition-colors max-sm:gap-1 max-sm:px-2 max-sm:text-small',
              tab.isCurrent
                ? 'bg-surface font-medium text-text shadow-sm'
                : 'text-text-muted hover:text-text',
            )}
          >
            {tab.label}
            {tab.badge}
          </AppLink>
        ))}
      </ScrollRow>
    </nav>
  );
}
