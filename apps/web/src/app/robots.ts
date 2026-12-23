import type { MetadataRoute } from 'next';
import { env } from '@/env';

const PRIVATE_PATHS = [
  '/account',
  '/login',
  '/signup',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/two-factor',
  '/unsubscribe',
  '/join',
  '/home-report',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: PRIVATE_PATHS.flatMap((path) => [path, `/es${path}`]),
      },
    ],
    sitemap: `${env.SITE_URL}/sitemap.xml`,
  };
}
