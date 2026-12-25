import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { FRAME } from './frame';

/**
 * Thông tin một người. Điện thoại và cột hồ sơ ở màn rộng (`ProfileSplit`): mỗi mục một dòng, nhãn và giá trị
 * ở hai đầu, để thấy hết mà không phải cuộn dài. Ở giữa hai cỡ đó thì xếp hai cột.
 */
export function FactList({ facts }: { facts: { label: string; value: ReactNode }[] }) {
  return (
    <dl
      className={cn(
        FRAME,
        'px-4 py-1 sm:max-xl:grid sm:max-xl:grid-cols-2 sm:max-xl:gap-x-8 sm:max-xl:gap-y-5 sm:max-xl:p-6 xl:px-5 xl:py-2',
      )}
    >
      {facts.map(({ label, value }) => (
        <div
          key={label}
          className="flex min-w-0 items-center justify-between gap-6 border-b border-border py-2.5 last:border-b-0 sm:max-xl:block sm:max-xl:border-b-0 sm:max-xl:py-0"
        >
          <dt className="shrink-0 text-small text-text-muted max-w-1/2 sm:max-xl:max-w-none">
            {label}
          </dt>
          <dd className="min-w-0 text-end text-small font-medium break-words sm:max-xl:mt-1 sm:max-xl:text-start sm:max-xl:text-body">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
