import type { LoggerOptions } from 'pino';
import type { Env } from './env';

export const REDACTED = '[redacted]';

/** Tên trường không bao giờ được ghi giá trị ra log, ở bất kỳ cấp nào tới độ sâu 3. */
const SENSITIVE_KEYS = [
  'password',
  'currentPassword',
  'newPassword',
  'passwordHash',
  'token',
  'accessToken',
  'refreshToken',
  'idToken',
  'credential',
  'authorization',
  'cookie',
  'set-cookie',
];

const REDACT_PATHS = SENSITIVE_KEYS.flatMap((key) => {
  const isIdentifier = /^[A-Za-z_]\w*$/.test(key);
  const child = isIdentifier ? `.${key}` : `["${key}"]`;
  return [...(isIdentifier ? [key] : []), `*${child}`, `*.*${child}`];
});

interface RequestLike {
  id: string;
  method: string;
  url: string;
  ip?: string;
}

/** Cấu hình Pino dùng chung cho Fastify và nestjs-pino, log dạng JSON một dòng. */
export function buildLoggerOptions(env: Pick<Env, 'LOG_LEVEL'>): LoggerOptions {
  return {
    level: env.LOG_LEVEL,
    redact: { paths: REDACT_PATHS, censor: REDACTED },
    serializers: {
      // Bỏ query string vì có thể chứa token, chỉ giữ thông tin để tra cứu.
      req: (request: RequestLike) => ({
        id: request.id,
        method: request.method,
        url: request.url.split('?')[0],
        ip: request.ip,
      }),
    },
  };
}
