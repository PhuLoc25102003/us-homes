import type { ReactNode } from 'react';
import { FRAME } from './frame';

/** Khung chung của các phần gần nhau trong trang cài đặt, mỗi phần một `SettingsSection`. */
export function SettingsPanel({ children }: { children: ReactNode }) {
  return <div className={FRAME}>{children}</div>;
}

interface Props {
  /** Cũng là chỗ để link `#id` nhảy tới. */
  id: string;
  title: string;
  hint?: ReactNode;
  /** Nút chính của phần này, cùng hàng với tên phần để khỏi phải tìm. */
  action?: ReactNode;
  children?: ReactNode;
}

/** Một phần của trang cài đặt, đặt trong `SettingsPanel`. */
export function SettingsSection({ id, title, hint, action, children }: Props) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-4 border-b border-border p-4 last:border-b-0 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id={id} className="scroll-mt-28 text-h3 font-semibold">
            {title}
          </h2>
          {hint ? <p className="mt-1 max-w-[65ch] text-small text-text-muted">{hint}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
