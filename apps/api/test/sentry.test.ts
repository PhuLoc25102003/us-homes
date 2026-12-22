import {
  addBreadcrumb,
  captureException,
  createTransport,
  getClient,
  init,
  logger,
  setTag,
  startSpan,
} from '@sentry/nestjs';
import { afterEach, describe, expect, it } from 'vitest';
import { buildSentryOptions } from '../src/config/sentry';

/** Để ở đây, xa chỗ ném lỗi: SDK gửi kèm vài dòng mã nguồn quanh chỗ đó. */
const EMAIL = 'maria@example.com';
const PHONE = '+15125552147';
const RESET_LINK = '/reset-password?token=abc123';

const env = {
  NODE_ENV: 'production' as const,
  SENTRY_DSN: 'https://key@o1.ingest.sentry.io/1',
  SENTRY_TRACES_SAMPLE_RATE: undefined,
};

afterEach(async () => {
  await getClient()?.close();
});

/** SDK thật, chỉ thay đường gửi: trả nguyên văn mọi gói tin đáng lẽ đã đi ra ngoài. */
async function sentBy(run: () => void): Promise<string> {
  const sent: string[] = [];
  init({
    ...buildSentryOptions({ ...env, SENTRY_TRACES_SAMPLE_RATE: 1 }),
    transport: (options) =>
      createTransport(options, ({ body }) => {
        sent.push(typeof body === 'string' ? body : new TextDecoder().decode(body));
        return Promise.resolve({ statusCode: 200 });
      }),
  });
  run();
  await getClient()?.flush(2000);
  return sent.join('\n');
}

describe('buildSentryOptions', () => {
  it('lấy mẫu 10% ở production, đổi được bằng biến môi trường', () => {
    expect(buildSentryOptions(env).tracesSampleRate).toBe(0.1);
    expect(buildSentryOptions({ ...env, SENTRY_TRACES_SAMPLE_RATE: 0 }).tracesSampleRate).toBe(0);
    expect(buildSentryOptions({ ...env, NODE_ENV: 'development' }).tracesSampleRate).toBe(1);
  });

  it('gói tin gửi đi không còn email, số điện thoại hay mã trong link', async () => {
    const sent = await sentBy(() => {
      setTag('requestId', 'r-123');
      addBreadcrumb({ message: `GET ${RESET_LINK}` });
      startSpan({ name: 'POST /leads' }, () => {
        startSpan({ name: `mail ${EMAIL}`, attributes: { phone: PHONE } }, () => {});
        captureException(new Error(`Key (email)=(${EMAIL}) exists`));
        logger.warn(`Gọi lại ${PHONE}`);
      });
    });

    expect(sent).toContain('r-123');
    expect(sent).toContain('[redacted]) exists');
    expect(sent).toContain('mail [redacted]');
    expect(sent).toContain('Gọi lại [redacted]');
    expect(sent).not.toMatch(/maria|abc123|5552147/);
  });
});
