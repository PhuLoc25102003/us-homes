'use client';

import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/common/state-views';

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useTranslation();
  return <ErrorState title={t('errors.title')} description={t('errors.hint')} onRetry={reset} />;
}
