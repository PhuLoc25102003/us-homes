import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Props extends Omit<ComponentProps<typeof Button>, 'children' | 'variant' | 'size'> {
  icon: LucideIcon;
  /** Tên việc: hiện khi trỏ chuột vào, và đọc cho trình đọc màn hình. */
  name: string;
}

/** Công cụ trong khung viết, là con trực tiếp của `MessageComposer`. Chỉ có biểu tượng, mọi nút một kiểu. */
export function ComposerTool({ icon: Icon, name, className, ...rest }: Props) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={name}
      title={name}
      className={cn('shrink-0 text-text-muted hover:text-text', className)}
      {...rest}
    >
      <Icon aria-hidden className="size-5" />
    </Button>
  );
}
