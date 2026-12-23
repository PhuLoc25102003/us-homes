import type { ReactNode } from 'react';
import { AppLink } from '@/components/common/app-link';
import { cn } from '@/lib/utils';

interface Props {
  label: string;
  tabs: { href: string; label: string; isCurrent: boolean; badge?: ReactNode }[];
}

/** Công tắc giữa hai, ba danh sách của cùng một trang. Menu giữa các trang là `AccountNav`. Màn hẹp mà chữ dài thì vuốt ngang. */
export function TabNav({ label, tabs }: Props) {
  return (
    <nav
      aria-label={label}
      className="relative flex max-w-full self-start overflow-x-auto rounded-full bg-surface-muted p-1 [scrollbar-width:none] max-sm:self-stretch"
    >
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
    </nav>
  );
}
