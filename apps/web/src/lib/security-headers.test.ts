import { describe, expect, it } from 'vitest';
import { buildContentSecurityPolicy, buildSecurityHeaders } from './security-headers';
import { THEME_SCRIPT_HASH } from './theme';

describe('buildContentSecurityPolicy', () => {
  it('trang công khai: script cho phép inline, không cho eval ở production', () => {
    const csp = buildContentSecurityPolicy({ apiUrl: 'https://api.example.com', isDev: false });
    expect(csp).toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).toContain("connect-src 'self' https://api.example.com");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it('có nonce thì bỏ unsafe-inline của script', () => {
    const csp = buildContentSecurityPolicy({ isDev: false, nonce: 'abc123' });
    expect(csp).toContain(
      `script-src 'self' 'nonce-abc123' '${THEME_SCRIPT_HASH}' 'strict-dynamic'`,
    );
    expect(csp).not.toMatch(/script-src[^;]*unsafe-inline/);
  });

  it('mở đúng máy chủ của Sentry, chỉ khi có DSN', () => {
    const sentryDsn = 'https://key@o1.ingest.us.sentry.io/42';
    expect(buildContentSecurityPolicy({ isDev: false, sentryDsn })).toMatch(
      /connect-src [^;]* https:\/\/o1\.ingest\.us\.sentry\.io;/,
    );
    expect(buildContentSecurityPolicy({ isDev: false, sentryDsn: '' })).not.toContain('sentry');
  });

  it('mở WebSocket tới API, hoặc tới máy chủ riêng của bản demo', () => {
    const apiUrl = 'https://web.example.com';
    expect(buildContentSecurityPolicy({ apiUrl, isDev: false })).toContain(
      ' wss://web.example.com ',
    );
    const demo = buildContentSecurityPolicy({
      apiUrl,
      liveUrl: 'https://api.example.com',
      isDev: false,
    });
    expect(demo).toContain(' wss://api.example.com ');
    expect(demo).not.toContain('wss://web.example.com');
  });

  it('chỉ lấy origin của API, bỏ đường dẫn', () => {
    expect(
      buildContentSecurityPolicy({ apiUrl: 'https://api.example.com/api/v1', isDev: false }),
    ).toContain('https://api.example.com ');
  });
});

describe('buildSecurityHeaders', () => {
  it('HSTS có preload ở production và tắt ở dev', () => {
    const names = (isDev: boolean) => buildSecurityHeaders({ isDev }).map(({ key }) => key);
    expect(names(false)).toContain('Strict-Transport-Security');
    expect(names(true)).not.toContain('Strict-Transport-Security');
  });
});
