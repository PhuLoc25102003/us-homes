import { LEAD_STATUSES, type LeadStatus } from '@homes/shared';
import { AppLink } from '@/components/common/app-link';

interface Props {
  label: string;
  allLabel: string;
  statusLabel: (status: LeadStatus) => string;
  hrefOf: (status?: LeadStatus) => string;
  current?: LeadStatus;
}

/** Lọc hộp thư theo trạng thái. Là link, nên trạng thái nằm trên URL và server tải đúng danh sách. */
export function InboxFilter({ label, allLabel, statusLabel, hrefOf, current }: Props) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {[undefined, ...LEAD_STATUSES].map((status) => (
        <AppLink
          key={status ?? 'all'}
          href={hrefOf(status)}
          aria-current={status === current ? 'true' : undefined}
          className="inline-flex min-h-11 items-center rounded-full border border-border-strong px-4 text-small transition-colors hover:bg-surface-muted aria-current:border-primary aria-current:bg-primary-soft aria-current:font-medium aria-current:text-primary"
        >
          {status ? statusLabel(status) : allLabel}
        </AppLink>
      ))}
    </nav>
  );
}
