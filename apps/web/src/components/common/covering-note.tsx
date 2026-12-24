import { Palmtree } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** Việc của đồng nghiệp đang nghỉ, hiện với người trực thay. */
export function CoveringNote({ name }: { name: string }) {
  const { t } = useTranslation();
  return (
    <p className="flex items-center gap-2 text-small text-text-muted">
      <Palmtree aria-hidden className="size-5 shrink-0" />
      {t('away.coveringFor', { name })}
    </p>
  );
}
