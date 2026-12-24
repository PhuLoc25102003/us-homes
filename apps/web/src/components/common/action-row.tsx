import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Hai tới bốn nút ngang vai nhau. Luôn chia đều một hàng, không nút nào rớt xuống dòng dưới; màn hẹp thì
 * chữ nằm dưới icon như thanh menu đáy. Nút phải là con trực tiếp và nên có icon.
 */
export function ActionRow({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'grid auto-cols-fr grid-flow-col gap-2 *:h-auto *:min-w-0 *:px-2 *:text-center *:text-small *:whitespace-normal max-sm:*:flex-col max-sm:*:gap-1 max-sm:*:rounded-lg max-sm:*:px-1 max-sm:*:text-tiny sm:*:px-3',
        className,
      )}
    >
      {children}
    </div>
  );
}
