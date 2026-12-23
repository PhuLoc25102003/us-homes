'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import type { ReactNode } from 'react';
import { AuthPromptProvider } from '@/components/common/auth-prompt';
import { Toaster } from '@/components/ui/sonner';
import type { Locale, Resources } from '@/lib/i18n/config';
import { I18nProvider } from '@/lib/i18n/provider';
import { getQueryClient } from '@/lib/query-client';

export function Providers({
  locale,
  resources,
  children,
}: {
  locale: Locale;
  resources: Resources;
  children: ReactNode;
}) {
  const queryClient = getQueryClient();
  return (
    <I18nProvider locale={locale} resources={resources}>
      <NuqsAdapter>
        <QueryClientProvider client={queryClient}>
          <AuthPromptProvider>{children}</AuthPromptProvider>
        </QueryClientProvider>
        <Toaster />
      </NuqsAdapter>
    </I18nProvider>
  );
}
