import bundleAnalyzer from '@next/bundle-analyzer';
import { withSentryConfig } from '@sentry/nextjs/config';
import type { NextConfig } from 'next';
import { buildApiRewrites } from './src/lib/api-rewrite';
import { buildSecurityHeaders } from './src/lib/security-headers';

const withBundleAnalyzer = bundleAnalyzer({ enabled: process.env.ANALYZE === 'true' });

/** Nơi giữ ảnh đã tải lên: kho S3 khi có, ngược lại là API. */
const photoOrigin =
  process.env.STORAGE_PUBLIC_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

/** Ảnh nhà từ MLS nằm ở máy chủ của họ. */
const mlsPhotoHosts = (process.env.MLS_PHOTO_HOSTS ?? '')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean);

const apiRewrites = buildApiRewrites({
  siteUrl: process.env.SITE_URL,
  apiUrl: process.env.NEXT_PUBLIC_API_URL,
  internalApiUrl: process.env.API_INTERNAL_URL,
});

/** Rewrite không chở được WebSocket, nên khi API đi qua web thì trình duyệt mở thẳng tới API thật. */
const liveUrl =
  process.env.NEXT_PUBLIC_LIVE_URL ||
  (apiRewrites.length > 0 ? process.env.API_INTERNAL_URL : undefined) ||
  '';

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_LIVE_URL: liveUrl },
  // Bật ngay từ đầu khi codebase còn nhỏ: không cần viết useMemo, useCallback.
  reactCompiler: true,
  poweredByHeader: false,
  // Hướng dẫn cho AI nằm ở CLAUDE.md gốc, không để `next dev` tự sinh AGENTS.md.
  agentRules: false,
  images: {
    formats: ['image/avif', 'image/webp'],
    // Chỉ cho host có trong danh sách (chống SSRF).
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      // Ảnh tài khoản Google của khách. Trình duyệt chỉ gọi web, không gọi Google.
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      new URL('/**', photoOrigin),
      ...mlsPhotoHosts.map((hostname) => ({ protocol: 'https' as const, hostname })),
    ],
    // Next chặn ảnh từ máy nội bộ. Chỉ mở khi chính API trên máy này phục vụ ảnh đã tải lên.
    dangerouslyAllowLocalIP: new URL(photoOrigin).hostname === 'localhost',
  },
  experimental: {
    optimizePackageImports: ['lucide-react'],
    // Công tắc riêng của phần nhắc nâng cấp, cũng ghi vào AGENTS.md. Dependabot lo việc này.
    agentUpgrade: false,
  },
  async rewrites() {
    return apiRewrites;
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: buildSecurityHeaders({
          apiUrl: process.env.NEXT_PUBLIC_API_URL,
          liveUrl,
          isDev: process.env.NODE_ENV === 'development',
          sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
        }),
      },
    ];
  },
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' },
    },
  },
};

/** Không có DSN thì giữ nguyên cấu hình Next: bản build không đụng tới Sentry. */
function withMonitoring(config: NextConfig): NextConfig {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return config;
  const authToken = process.env.SENTRY_AUTH_TOKEN;
  return withSentryConfig(config, {
    org: process.env.SENTRY_ORG,
    project: process.env.SENTRY_PROJECT,
    authToken,
    silent: !process.env.CI,
    telemetry: false,
    // Tải source map lên rồi xoá khỏi bản build, để không ai tải được mã nguồn từ web.
    sourcemaps: { upload: Boolean(authToken), delete: true },
    // Trang tĩnh dựng lại mà nội dung không đổi thì phải y hệt, để CDN không ghi lại.
    deterministicPrerenders: true,
  });
}

export default withBundleAnalyzer(withMonitoring(nextConfig));
