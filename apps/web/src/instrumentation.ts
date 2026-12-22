import type { Instrumentation } from 'next';

/** Next gọi một lần khi server khởi động. Không có DSN thì không nạp SDK. */
export async function register(): Promise<void> {
  if (process.env.NEXT_PUBLIC_SENTRY_DSN && process.env.NEXT_RUNTIME === 'nodejs') {
    const { initServerMonitoring } = await import('@/lib/monitoring-server');
    initServerMonitoring();
  }
}

/** Lỗi khi dựng trang ở server, trong `proxy.ts` và route handler. */
export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (process.env.NEXT_PUBLIC_SENTRY_DSN && process.env.NEXT_RUNTIME === 'nodejs') {
    const { captureRequestError } = await import('@/lib/monitoring-server');
    captureRequestError(...args);
  }
};
