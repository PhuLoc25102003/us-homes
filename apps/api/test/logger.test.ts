import { Writable } from 'node:stream';
import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { buildLoggerOptions, REDACTED } from '../src/config/logger';

function logged(fields: object): Record<string, unknown> {
  let line = '';
  const stream = new Writable({
    write(chunk, _encoding, done) {
      line += String(chunk);
      done();
    },
  });
  pino(buildLoggerOptions({ LOG_LEVEL: 'info' }), stream).info(fields);
  return JSON.parse(line) as Record<string, unknown>;
}

describe('buildLoggerOptions', () => {
  it('ẩn mật khẩu, token và cookie ở mọi cấp', () => {
    expect(
      logged({ password: 'p', body: { accessToken: 't' }, req2: { headers: { cookie: 'c' } } }),
    ).toMatchObject({
      password: REDACTED,
      body: { accessToken: REDACTED },
      req2: { headers: { cookie: REDACTED } },
    });
  });

  it('bỏ query string của request vì có thể chứa token', () => {
    const req = { id: '1', method: 'GET', url: '/api/v1/x?token=secret', ip: '127.0.0.1' };
    expect(logged({ req })).toMatchObject({ req: { url: '/api/v1/x' } });
  });
});
