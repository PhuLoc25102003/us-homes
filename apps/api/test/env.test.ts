import { describe, expect, it } from 'vitest';
import { parseTrustedProxies, validateEnv } from '../src/config/env';

describe('validateEnv', () => {
  const env = {
    DATABASE_URL: 'postgresql://localhost/x',
    AUTH_SECRET: 'x'.repeat(32),
    SMTP_URL: 'smtps://resend:key@smtp.resend.com:2465',
    MAIL_FROM: 'Homes <no-reply@example.com>',
  };

  it('production thiếu cấu hình mail thì dừng, vì không ai xác minh được email', () => {
    const production = { ...env, NODE_ENV: 'production' };
    expect(validateEnv(production).SMTP_URL).toBe(env.SMTP_URL);
    expect(() => validateEnv({ ...production, SMTP_URL: '' })).toThrow(/SMTP_URL/);
    expect(() => validateEnv({ ...production, MAIL_FROM: undefined })).toThrow(/MAIL_FROM/);
  });

  it('có MLS_SOURCE thì phải đủ địa chỉ và khoá, và tên không trùng nhà tự nhập', () => {
    const mls = { ...env, MLS_SOURCE: 'Test MLS', MLS_API_URL: 'https://mls.example' };
    expect(() => validateEnv(mls)).toThrow(/MLS_CLIENT_SECRET/);
    expect(validateEnv({ ...mls, MLS_CLIENT_SECRET: 'token' }).MLS_SOURCE).toBe('Test MLS');
    expect(() =>
      validateEnv({ ...mls, MLS_CLIENT_SECRET: 'x', MLS_TOKEN_URL: 'https://mls.example/token' }),
    ).toThrow(/MLS_CLIENT_ID/);
    expect(() => validateEnv({ ...env, MLS_SOURCE: 'Manual' })).toThrow(/MLS_SOURCE/);
  });

  it('SMTP_URL phải là địa chỉ SMTP', () => {
    expect(() => validateEnv({ ...env, SMTP_URL: 'https://smtp.resend.com' })).toThrow(/SMTP_URL/);
  });
});

describe('parseTrustedProxies', () => {
  it('để trống thì không tin proxy nào', () => {
    expect(parseTrustedProxies('')).toBe(false);
    expect(parseTrustedProxies(' , ')).toBe(false);
  });

  it('nhận danh sách IP hoặc CIDR', () => {
    expect(parseTrustedProxies('10.0.0.0/8, 127.0.0.1')).toEqual(['10.0.0.0/8', '127.0.0.1']);
  });

  it('nhận số tầng proxy khi IP của proxy thay đổi', () => {
    const trust = parseTrustedProxies('2');

    expect(typeof trust).toBe('function');
    expect(typeof parseTrustedProxies(' 12 ')).toBe('function');
    expect(parseTrustedProxies('2d')).toEqual(['2d']);
    if (typeof trust === 'function') {
      expect([0, 1, 2].map((hop) => trust('203.0.113.1', hop))).toEqual([true, true, false]);
    }
  });
});
