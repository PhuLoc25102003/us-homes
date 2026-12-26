import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Props extends Omit<ComponentProps<typeof Button>, 'children' | 'variant' | 'size'> {
  icon: LucideIcon;
  /** Tên đủ nghĩa: đọc cho trình đọc màn hình, hiện khi trỏ chuột vào. */
  name: string;
  /** Một hai chữ cạnh icon. Bỏ trống thì chỉ có icon. */
  short?: string;
  /** Việc nên làm lúc này. */
  isSuggested?: boolean;
}

/** Công cụ trong khung viết. Đang viết thì chỉ còn icon, nhường chỗ cho lời nhắc bên cạnh. */
export function ComposerTool({
  icon: Icon,
  name,
  short,
  isSuggested = false,
  className,
  ...rest
}: Props) {
  return (
    <Button
      variant="ghost"
      aria-label={name}
      title={name}
      className={cn(
        'min-w-11 gap-1.5 px-3 text-small group-data-writing/composer:px-0 @max-[19rem]:px-0',
        isSuggested
          ? 'bg-primary-soft text-primary hover:bg-primary-soft'
          : 'text-text-muted hover:text-text',
        className,
      )}
      {...rest}
    >
      <Icon aria-hidden className="size-5 shrink-0" />
      {short ? (
        <span className="group-data-writing/composer:hidden @max-[19rem]:hidden">{short}</span>
      ) : null}
    </Button>
  );
}
