import type { MetadataRoute } from 'next';
import { env } from '@/env';
import { LOCALES } from '@/lib/i18n/config';
import { localePath } from '@/lib/locale-path';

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
  '/visit',
  '/chat',
  '/homes-for-you',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: PRIVATE_PATHS.flatMap((path) =>
          LOCALES.map((locale) => localePath(locale, path)),
        ),
      },
    ],
    sitemap: `${env.SITE_URL}/sitemap.xml`,
  };
}
