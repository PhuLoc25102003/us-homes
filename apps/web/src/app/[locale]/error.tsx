'use client';

import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/common/state-views';
import { reportRenderError } from '@/lib/monitoring';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useTranslation();
  useEffect(() => reportRenderError(error), [error]);
  return <ErrorState title={t('errors.title')} description={t('errors.hint')} onRetry={reset} />;
}
