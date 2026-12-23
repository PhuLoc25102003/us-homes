/** Không import `@/env` ở đây: file này nằm trong JS tải đầu tiên của mọi trang. */
const ENABLED = Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN);
const MAX_EARLY_ERRORS = 10;

let sdk: typeof import('./monitoring-sdk') | undefined;
/** Lỗi xảy ra trước khi SDK tải xong. */
const earlyErrors: unknown[] = [];

function reportError(error: unknown): void {
  if (sdk) sdk.captureException(error);
  else if (earlyErrors.length < MAX_EARLY_ERRORS) earlyErrors.push(error);
}

/** Lỗi mà `error.tsx` đã bắt. Có `digest` là lỗi ở server, `instrumentation.ts` đã báo rồi. */
export function reportRenderError(error: Error & { digest?: string }): void {
  if (ENABLED && !error.digest) reportError(error);
}

export function reportRouteChange(href: string, type: string): void {
  sdk?.captureRouterTransitionStart(href, type);
}

/** SDK nặng hơn cả một trang, nên chỉ tải khi trang đã xong việc của nó. */
export function startMonitoring(): void {
  // Người dùng đã yêu cầu không chia sẻ dữ liệu, xem docs/04-security.md.
  const optedOut = 'globalPrivacyControl' in navigator && navigator.globalPrivacyControl === true;
  if (!ENABLED || optedOut) return;

  const onError = (event: ErrorEvent) => reportError(event.error);
  const onRejection = (event: PromiseRejectionEvent) => reportError(event.reason);
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);

  const load = async () => {
    const loaded = await import('./monitoring-sdk');
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
    loaded.initMonitoring();
    sdk = loaded;
    earlyErrors.splice(0).forEach(reportError);
  };
  const loadWhenIdle = () => {
    // Safari chưa có `requestIdleCallback`. Tải hỏng thì trang vẫn chạy, chỉ mất phần báo lỗi.
    const idle = window.requestIdleCallback ?? ((run: () => void) => setTimeout(run, 1000));
    idle(() => void load().catch(() => undefined));
  };
  if (document.readyState === 'complete') loadWhenIdle();
  else window.addEventListener('load', loadWhenIdle, { once: true });
}
