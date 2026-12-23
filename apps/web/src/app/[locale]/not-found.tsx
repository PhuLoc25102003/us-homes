import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { DEFAULT_LOCALE } from '@/lib/i18n/config';
import { getT } from '@/lib/i18n/server';

/** Không đọc được params ở not-found, nên dùng ngôn ngữ mặc định. */
export default async function NotFound() {
  const { t } = await getT(DEFAULT_LOCALE);
  return (
    <div className="flex flex-col items-start gap-3 py-8">
      <h1 className="font-display text-city font-light text-balance">
        {t('errors.notFoundTitle')}
      </h1>
      <p className="text-text-muted">{t('errors.notFoundHint')}</p>
      <Button asChild>
        <AppLink href="/">{t('errors.back')}</AppLink>
      </Button>
    </div>
  );
}
