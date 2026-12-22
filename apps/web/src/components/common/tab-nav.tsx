import type { ReactNode } from 'react';
import { AppLink } from '@/components/common/app-link';
import { cn } from '@/lib/utils';

interface Props {
  label: string;
  tabs: { href: string; label: string; isCurrent: boolean; badge?: ReactNode }[];
}

/** Công tắc giữa hai, ba danh sách của cùng một trang. Menu giữa các trang là `AccountNav`. */
export function TabNav({ label, tabs }: Props) {
  return (
    <nav
      aria-label={label}
      className="flex max-w-full self-start rounded-full bg-surface-muted p-1 max-sm:self-stretch"
    >
      {tabs.map((tab) => (
        <AppLink
          key={tab.href}
          href={tab.href}
          aria-current={tab.isCurrent ? 'page' : undefined}
          className={cn(
            'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full px-5 whitespace-nowrap max-sm:px-3 transition-colors',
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
