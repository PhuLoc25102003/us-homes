import { AppLink } from '@/components/common/app-link';
import { cn } from '@/lib/utils';

interface Props {
  label: string;
  tabs: { href: string; label: string; isCurrent: boolean }[];
}

/** Hàng link chuyển giữa các trang cùng nhóm, cuộn ngang khi không đủ chỗ. */
export function TabNav({ label, tabs }: Props) {
  return (
    <nav aria-label={label} className="flex gap-1 overflow-x-auto border-b border-border p-1 pb-0">
      {tabs.map((tab) => (
        <AppLink
          key={tab.href}
          href={tab.href}
          aria-current={tab.isCurrent ? 'page' : undefined}
          className={cn(
            '-mb-px inline-flex min-h-11 items-center border-b-2 border-transparent px-3 whitespace-nowrap text-text-muted hover:text-text',
            tab.isCurrent && 'border-primary font-medium text-text',
          )}
        >
          {tab.label}
        </AppLink>
      ))}
    </nav>
  );
}
