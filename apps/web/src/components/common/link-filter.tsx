import { AppLink } from '@/components/common/app-link';

interface Props {
  label: string;
  options: { href: string; label: string; isCurrent: boolean }[];
}

/** Lọc một danh sách. Là link, nên bộ lọc nằm trên URL và server tải đúng danh sách. */
export function LinkFilter({ label, options }: Props) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <AppLink
          key={option.href}
          href={option.href}
          aria-current={option.isCurrent ? 'true' : undefined}
          className="inline-flex min-h-11 items-center rounded-full border border-border-strong px-4 text-small transition-colors hover:bg-surface-muted aria-current:border-primary aria-current:bg-primary-soft aria-current:font-medium aria-current:text-primary"
        >
          {option.label}
        </AppLink>
      ))}
    </nav>
  );
}
