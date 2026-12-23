import { toast } from 'sonner';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';

/** Thông báo thoáng qua kèm một đường dẫn, như mời đăng nhập để lưu. */
export function toastWithLink(message: string, link: { href: string; label: string }) {
  toast(message, {
    action: (
      <Button asChild variant="secondary" className="ml-auto">
        <AppLink href={link.href}>{link.label}</AppLink>
      </Button>
    ),
  });
}
