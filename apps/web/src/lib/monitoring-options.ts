import type { BrowserOptions, ExhaustiveDataCollection } from '@sentry/nextjs';
import { COLLECT_NOTHING, scrub } from '@homes/shared';
import { env } from '@/env';

/** Phần cấu hình Sentry giống nhau ở trình duyệt và server Next. */
export const monitoringOptions = {
  dsn: env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate:
    env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE ?? (process.env.NODE_ENV === 'production' ? 0.1 : 1),
  dataCollection: COLLECT_NOTHING satisfies ExhaustiveDataCollection,
  beforeSend: (event) => scrub(event),
  beforeSendLog: (log) => scrub(log),
  beforeSendSpan: (span) => scrub(span),
  beforeBreadcrumb: (breadcrumb) => scrub(breadcrumb),
} satisfies BrowserOptions;
