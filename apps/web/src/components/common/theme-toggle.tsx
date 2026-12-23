'use client';

import { Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { toggleTheme } from '@/lib/theme';

interface Props {
  /** Trong menu có đủ chỗ thì ghi rõ chữ, thay vì chỉ có icon. */
  withLabel?: boolean;
}

/** Server không biết khách đang xem sáng hay tối, nên vẽ cả hai và để CSS chọn. */
export function ThemeToggle({ withLabel = false }: Props) {
  const { t } = useTranslation();
  return (
    <Button
      variant="onBrand"
      size={withLabel ? 'default' : 'icon'}
      aria-label={withLabel ? undefined : t('nav.theme')}
      onClick={(event) => void toggleTheme(event.currentTarget)}
    >
      <Moon aria-hidden className="size-5 dark:hidden" />
      <Sun aria-hidden className="hidden size-5 dark:block" />
      {withLabel ? (
        <>
          <span className="dark:hidden">{t('nav.dark')}</span>
          <span className="hidden dark:inline">{t('nav.light')}</span>
        </>
      ) : null}
    </Button>
  );
}
