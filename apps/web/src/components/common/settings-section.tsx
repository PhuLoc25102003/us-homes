import type { ReactNode } from 'react';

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
      className="grid gap-x-12 gap-y-3 border-t border-border pt-6 xl:grid-cols-[15rem_minmax(0,1fr)] xl:pt-8"
    >
      <h2 id={id} className="text-h3 font-semibold">
        {title}
      </h2>
      <div className="flex max-w-[65ch] flex-col gap-3">{children}</div>
    </section>
  );
}
