import { pinoIntegration, type ExhaustiveDataCollection, type NodeOptions } from '@sentry/nestjs';
import { COLLECT_NOTHING, scrub } from '@homes/shared';
import type { Env } from './env';

/**
 * Pino là nguồn duy nhất: log từ `warn` thành Sentry Logs, từ `error` thành sự cố. Lỗi nghiệp vụ 4xx
 * không ghi log ở mức đó nên không lên Sentry.
 */
export function buildSentryOptions(
  env: Pick<Env, 'NODE_ENV' | 'SENTRY_DSN' | 'SENTRY_TRACES_SAMPLE_RATE'>,
): NodeOptions {
  return {
    dsn: env.SENTRY_DSN,
    environment: env.NODE_ENV,
    tracesSampleRate: env.SENTRY_TRACES_SAMPLE_RATE ?? (env.NODE_ENV === 'production' ? 0.1 : 1),
    // Nhận trace từ web, không gửi mã trace cho Google, Census hay kho ảnh.
    tracePropagationTargets: [],
    // Hook nội bộ của Fastify (hơn 10 mục mỗi request) và máy chủ hỏi thăm sức khoẻ.
    ignoreSpans: [/^fastify .*- on[A-Z]/, { attributes: { 'url.path': '/api/v1/health' } }],
    // Người lạ gọi API công khai không ép được việc lấy mẫu.
    strictTraceContinuation: true,
    includeServerName: false,
    dataCollection: COLLECT_NOTHING satisfies ExhaustiveDataCollection,
    integrations: [
      pinoIntegration({
        log: { levels: ['warn', 'error', 'fatal'] },
        error: { levels: ['error', 'fatal'] },
      }),
    ],
    beforeSend: (event) => scrub(event),
    beforeSendLog: (log) => scrub(log),
    beforeSendSpan: (span) => scrub(span),
    beforeBreadcrumb: (breadcrumb) => scrub(breadcrumb),
  };
}
