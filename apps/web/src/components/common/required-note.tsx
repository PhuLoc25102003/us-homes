import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

/** Giải thích dấu sao, ở đầu form có cả ô bắt buộc lẫn ô tuỳ ý. */
export function RequiredNote({ className }: { className?: string }) {
  const { t } = useTranslation();
  return <p className={cn('text-small text-text-muted', className)}>{t('form.required')}</p>;
}
