import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { AppLink } from './app-link';
import { FRAME, LIST_ROW } from './frame';

interface PanelProps {
  title: string;
  hint: string;
  /** Trang có đủ danh sách. Bỏ trống khi mọi dòng đã hiện ở đây. */
  more?: { href: string; label: string } | null;
  children: ReactNode;
}

/** Vài dòng đầu của một danh sách. Dữ liệu nhiều tới đâu thì khung vẫn cao chừng này. */
export function ListPanel({ title, hint, more, children }: PanelProps) {
  return (
    <section className={FRAME}>
      <div className="p-4 sm:px-5">
        <h2 className="text-h3 font-semibold">{title}</h2>
        <p className="mt-0.5 text-small text-text-muted">{hint}</p>
      </div>
      <ul className="border-t border-border empty:hidden">{children}</ul>
      {more ? (
        <AppLink
          href={more.href}
          className="flex min-h-12 items-center border-t border-border px-4 text-small font-medium text-primary underline-offset-4 -outline-offset-4 hover:underline sm:px-5"
        >
          {more.label}
        </AppLink>
      ) : null}
    </section>
  );
}

interface RowProps {
  href: string;
  name: string;
  /** Số hay ngày ở cuối dòng. */
  aside?: ReactNode;
  /** Dòng phụ hay thanh so sánh nằm dưới tên. */
  children?: ReactNode;
}

export function PanelRow({ href, name, aside, children }: RowProps) {
  return (
    <li className={cn(LIST_ROW, 'flex min-h-16 flex-col justify-center py-3')}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <AppLink
          href={href}
          className="relative min-w-0 font-medium break-words underline-offset-4 before:absolute before:inset-x-0 before:-inset-y-2.5 hover:underline"
        >
          {name}
        </AppLink>
        {aside ? <span className="text-small text-text-muted">{aside}</span> : null}
      </div>
      {children}
    </li>
  );
}
