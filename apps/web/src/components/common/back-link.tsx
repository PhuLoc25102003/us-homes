import { ChevronLeft } from 'lucide-react';
import { AppLink } from '@/components/common/app-link';

/** Đường quay về danh sách, đứng trên tiêu đề trang. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <AppLink
      href={href}
      className="-ml-1 inline-flex min-h-11 items-center gap-1 text-text-muted hover:text-text"
    >
      <ChevronLeft aria-hidden className="size-5" />
      {label}
    </AppLink>
  );
}
