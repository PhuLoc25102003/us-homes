import { breadcrumbsIntegration, init } from '@sentry/nextjs';
import { env } from '@/env';
import { monitoringOptions } from './monitoring-options';

export { captureException, captureRouterTransitionStart } from '@sentry/nextjs';

export function initMonitoring(): void {
  init({
    ...monitoringOptions,
    // Nối trace của trang với request sang API; không gửi mã trace cho nơi khác.
    tracePropagationTargets: [new URL(env.NEXT_PUBLIC_API_URL).origin],
    // Console có thể chứa bất cứ thứ gì.
    beforeBreadcrumb: (breadcrumb) =>
      breadcrumb.category === 'console' ? null : monitoringOptions.beforeBreadcrumb(breadcrumb),
    integrations: [
      // Nhãn của nút có thể chứa tên khách.
      breadcrumbsIntegration({ dom: false }),
    ],
  });
}
