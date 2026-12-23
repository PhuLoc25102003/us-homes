import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { FRAME } from './message-list';

interface Props {
  id: string;
  title: string;
  children: ReactNode;
}

/** Một phần của trang cài đặt. Màn rộng thì tên phần đứng bên trái, để lướt mắt là tìm được. */
export function SettingsSection({ id, title, children }: Props) {
  return (
    <section
      aria-labelledby={id}
      className={cn(FRAME, 'grid gap-x-12 gap-y-3 p-4 sm:p-6 xl:grid-cols-[13rem_minmax(0,1fr)]')}
    >
      <h2 id={id} className="text-h3 font-semibold">
        {title}
      </h2>
      <div className="flex max-w-[65ch] flex-col gap-3">{children}</div>
    </section>
  );
}
