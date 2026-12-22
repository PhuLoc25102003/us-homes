import type { MetadataRoute } from 'next';
import { env } from '@/env';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/account', '/login', '/signup', '/es/account', '/es/login', '/es/signup'],
      },
    ],
    sitemap: `${env.SITE_URL}/sitemap.xml`,
  };
}
