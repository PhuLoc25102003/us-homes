import bundleAnalyzer from '@next/bundle-analyzer';
import type { NextConfig } from 'next';
import { buildSecurityHeaders } from './src/lib/security-headers';

const withBundleAnalyzer = bundleAnalyzer({ enabled: process.env.ANALYZE === 'true' });

const nextConfig: NextConfig = {
  // Bật ngay từ đầu khi codebase còn nhỏ: không cần viết useMemo, useCallback.
  reactCompiler: true,
  poweredByHeader: false,
  // Hướng dẫn cho AI nằm ở CLAUDE.md gốc, không để `next dev` tự sinh AGENTS.md.
  agentRules: false,
  images: {
    formats: ['image/avif', 'image/webp'],
    // Thêm host CDN ảnh thật (Cloudinary, imgix) khi có. Chỉ cho host có trong danh sách (chống SSRF).
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
    ],
  },
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: buildSecurityHeaders({
          apiUrl: process.env.NEXT_PUBLIC_API_URL,
          isDev: process.env.NODE_ENV === 'development',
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

export default withBundleAnalyzer(nextConfig);
