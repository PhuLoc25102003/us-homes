import { NextResponse, type NextRequest } from 'next/server';
import { buildContentSecurityPolicy } from '@/lib/security-headers';
import { DEFAULT_LOCALE, LOCALES } from '@/lib/i18n/config';

const PREFIXED = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);
const NONCE_PATHS =
  /^(?:\/(?:es))?\/(?:account|login|signup|verify-email|forgot-password|reset-password|two-factor|unsubscribe|join|home-report)(?:\/|$)/;

/**
 * 1. Ngôn ngữ mặc định không có tiền tố: `/homes` được rewrite nội bộ thành `/en/homes`, còn
 *    `/en/homes` bị đưa về `/homes` (mỗi trang một URL).
 * 2. Trang cần đăng nhập, trang nhập mật khẩu và trang mở bằng link riêng (`NONCE_PATHS`) nhận CSP có nonce. Trang công khai
 *    giữ CSP tĩnh trong next.config để vẫn cache được ở CDN.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === `/${DEFAULT_LOCALE}` || pathname.startsWith(`/${DEFAULT_LOCALE}/`)) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(DEFAULT_LOCALE.length + 1) || '/';
    return NextResponse.redirect(url, 308);
  }

  const hasPrefix = PREFIXED.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`),
  );
  const headers = new Headers(request.headers);
  let csp: string | undefined;

  if (NONCE_PATHS.test(pathname)) {
    const nonce = btoa(crypto.randomUUID());
    csp = buildContentSecurityPolicy({
      apiUrl: process.env.NEXT_PUBLIC_API_URL,
      isDev: process.env.NODE_ENV === 'development',
      sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
      nonce,
    });
    headers.set('x-nonce', nonce);
    headers.set('content-security-policy', csp);
  }

  const response = hasPrefix
    ? NextResponse.next({ request: { headers } })
    : NextResponse.rewrite(new URL(`/${DEFAULT_LOCALE}${pathname}${search}`, request.url), {
        request: { headers },
      });
  if (csp) response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  // Bỏ qua API nội bộ của Next, file tĩnh (có dấu chấm) và metadata route.
  matcher: ['/((?!api|_next|.*\\..*).*)'],
};
