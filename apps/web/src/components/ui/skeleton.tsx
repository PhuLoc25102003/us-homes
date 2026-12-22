import { cn } from '@/lib/utils';

/** Khối chờ đúng hình nội dung, tắt chuyển động khi người dùng chọn giảm chuyển động. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        'animate-pulse rounded-md bg-surface-muted motion-reduce:animate-none',
        className,
      )}
    />
  );
}
