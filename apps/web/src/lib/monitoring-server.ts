import 'server-only';
import { init } from '@sentry/nextjs';
import { env } from '@/env';
import { monitoringOptions } from './monitoring-options';

export { captureRequestError } from '@sentry/nextjs';

export function initServerMonitoring(): void {
  const apiOrigins = [env.NEXT_PUBLIC_API_URL, env.API_INTERNAL_URL].filter(Boolean);
  init({
    ...monitoringOptions,
    includeServerName: false,
    // Mỗi trang có hàng chục ảnh, ghi trace chỉ tốn hạn mức.
    ignoreSpans: [{ attributes: { 'http.target': /^\/_next\/image/ } }],
    tracePropagationTargets: apiOrigins.map((url) => new URL(url).origin),
  });
}
