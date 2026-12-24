import { THEME_SCRIPT_HASH } from './theme';

const DEFAULT_API_URL = 'http://localhost:4000';

interface SecurityHeaderOptions {
  /** Origin của API (không kèm đường dẫn). */
  apiUrl?: string;
  /** Origin nhận WebSocket khi không phải là API. */
  liveUrl?: string;
  isDev: boolean;
  /** Có thì cho trình duyệt gửi lỗi tới đúng máy chủ trong DSN. */
  sentryDsn?: string;
  /** Có nonce thì dùng CSP chặt (`strict-dynamic`), không còn `'unsafe-inline'` cho script. */
  nonce?: string;
}

/** Nguồn ảnh listing và tile bản đồ. Thêm domain thật khi chọn nhà cung cấp. */
const IMAGE_SOURCES = ['https://images.unsplash.com', 'https://res.cloudinary.com'];
const MAP_TILE_SOURCES = [
  'https://tiles.openfreemap.org',
  'https://demotiles.maplibre.org',
  // Ảnh vệ tinh của USGS, không cần khoá.
  'https://basemap.nationalmap.gov',
];
const TURNSTILE = 'https://challenges.cloudflare.com';

/**
 * CSP cho trang công khai (listing, khu vực) dùng `'unsafe-inline'` để vẫn render tĩnh và cache
 * ở CDN: nonce buộc mọi trang phải render động. Trang có đăng nhập (`/account`, `/login`) được
 * `src/proxy.ts` ghi đè bằng CSP có nonce. Xem docs/adr/0006-csp-nonce-cho-trang-dang-nhap.md.
 */
export function buildContentSecurityPolicy({
  apiUrl,
  liveUrl,
  isDev,
  sentryDsn,
  nonce,
}: SecurityHeaderOptions): string {
  const apiOrigin = new URL(apiUrl || DEFAULT_API_URL).origin;
  const connect = [
    "'self'",
    apiOrigin,
    new URL(liveUrl || apiOrigin).origin.replace(/^http/, 'ws'),
    ...MAP_TILE_SOURCES,
    TURNSTILE,
    ...(sentryDsn ? [new URL(sentryDsn).origin] : []),
    ...(isDev ? ['ws:'] : []),
  ];
  const script = nonce
    ? `script-src 'self' 'nonce-${nonce}' '${THEME_SCRIPT_HASH}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`
    : `script-src 'self' 'unsafe-inline' ${TURNSTILE}${isDev ? " 'unsafe-eval'" : ''}`;
  const directives = [
    "default-src 'self'",
    script,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${IMAGE_SOURCES.join(' ')} ${MAP_TILE_SOURCES.join(' ')}`,
    "font-src 'self'",
    `connect-src ${connect.join(' ')}`,
    "worker-src 'self' blob:",
    `frame-src ${TURNSTILE}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  return directives.join('; ');
}

export function buildSecurityHeaders(options: SecurityHeaderOptions) {
  const headers = [
    { key: 'Content-Security-Policy', value: buildContentSecurityPolicy(options) },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    // Chỉ mở vị trí khi người dùng bấm "gần tôi" (chưa làm), camera và micro không dùng.
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
  ];
  if (!options.isDev) {
    headers.push({
      key: 'Strict-Transport-Security',
      value: 'max-age=63072000; includeSubDomains; preload',
    });
  }
  return headers;
}
