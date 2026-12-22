import Image from 'next/image';
import { cn } from '@/lib/utils';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('');

/** Ảnh chân dung, chưa có ảnh thì là chữ cái đầu của tên. `className` quyết định kích thước. */
export function AgentPortrait({
  name,
  photoUrl,
  alt,
  sizes,
  className,
  priority,
}: {
  name: string;
  photoUrl: string | null;
  /** Rỗng khi tên đã nằm ngay cạnh, trong cùng một link. */
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <div className={cn('relative overflow-hidden bg-surface-muted', className)}>
      {photoUrl ? (
        <Image
          src={photoUrl}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover"
        />
      ) : (
        <span aria-hidden className="absolute inset-0 grid place-items-center text-text-muted">
          {initials(name)}
        </span>
      )}
    </div>
  );
}
