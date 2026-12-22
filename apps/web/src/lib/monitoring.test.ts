import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({
  initMonitoring: vi.fn(),
  captureException: vi.fn(),
  captureRouterTransitionStart: vi.fn(),
}));
vi.mock('./monitoring-sdk', () => sdk);

/** Module đọc DSN lúc nạp, nên mỗi ca nạp lại. */
async function load(dsn: string) {
  vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', dsn);
  vi.resetModules();
  return import('./monitoring');
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('requestIdleCallback', (run: () => void) => setTimeout(run, 0));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'globalPrivacyControl');
});

const DSN = 'https://key@o1.ingest.sentry.io/1';
const settle = () => new Promise((done) => setTimeout(done, 20));

describe('startMonitoring', () => {
  it('không có DSN thì không nạp SDK', async () => {
    const { startMonitoring, reportRenderError } = await load('');
    startMonitoring();
    reportRenderError(new Error('x'));
    await settle();
    expect(sdk.initMonitoring).not.toHaveBeenCalled();
    expect(sdk.captureException).not.toHaveBeenCalled();
  });

  it('trình duyệt bật Global Privacy Control thì không nạp SDK', async () => {
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true });
    const { startMonitoring } = await load(DSN);
    startMonitoring();
    await settle();
    expect(sdk.initMonitoring).not.toHaveBeenCalled();
  });

  it('giữ lỗi xảy ra trước khi SDK tải xong rồi gửi, lỗi sau đó gửi ngay', async () => {
    const { startMonitoring, reportRenderError } = await load(DSN);
    const early = new Error('early');
    startMonitoring();
    window.dispatchEvent(new ErrorEvent('error', { error: early }));
    expect(sdk.captureException).not.toHaveBeenCalled();

    await vi.waitFor(() => expect(sdk.captureException).toHaveBeenCalledWith(early));
    expect(sdk.initMonitoring).toHaveBeenCalledBefore(sdk.captureException);

    const late = new Error('late');
    reportRenderError(late);
    expect(sdk.captureException).toHaveBeenLastCalledWith(late);
  });

  it('lỗi có digest đã được server báo nên không gửi lần hai', async () => {
    const { startMonitoring, reportRenderError } = await load(DSN);
    startMonitoring();
    await vi.waitFor(() => expect(sdk.initMonitoring).toHaveBeenCalled());
    reportRenderError(Object.assign(new Error('server'), { digest: '123' }));
    expect(sdk.captureException).not.toHaveBeenCalled();
  });
});
