'use client';

import { Printer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

/** Mở hộp in của trình duyệt, ở đó cũng lưu thành PDF được. */
export function PrintButton() {
  const { t } = useTranslation();
  return (
    <Button onClick={() => window.print()}>
      <Printer aria-hidden className="size-5" />
      {t('flyer.print')}
    </Button>
  );
}
