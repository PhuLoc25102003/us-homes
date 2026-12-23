'use client';

import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';

/** Next không đưa `params` vào đây, nên lấy ngôn ngữ từ layout qua context. */
export default function NotFound() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  return (
    <div className="flex flex-col items-start gap-3 py-8">
      <h1 className="font-display text-city font-light text-balance">
        {t('errors.notFoundTitle')}
      </h1>
      <p className="text-text-muted">{t('errors.notFoundHint')}</p>
      <Button asChild>
        <AppLink href={toPath(routes.home)}>{t('errors.back')}</AppLink>
      </Button>
    </div>
  );
}
