'use client';

import { Share2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

/** Mở bảng chia sẻ của máy; trình duyệt không có thì chép link. */
export function ShareButton({ url, title }: { url: string; title: string }) {
  const { t } = useTranslation();
  const onShare = async () => {
    if (typeof navigator.share === 'function') {
      // Khách đóng bảng chia sẻ cũng ném lỗi, nên không báo gì.
      await navigator.share({ url, title }).catch(() => undefined);
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t('share.copied'));
    } catch {
      toast.error(t('share.failed'));
    }
  };
  return (
    <Button
      variant="secondary"
      size="icon"
      aria-label={t('share.home')}
      onClick={() => void onShare()}
      className="rounded-full"
    >
      <Share2 aria-hidden className="size-5" />
    </Button>
  );
}
