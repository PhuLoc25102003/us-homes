import type { MetadataRoute } from 'next';

const NAMESPACES =
  'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml"';

const escapeXml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Một sitemap. Next chỉ tự viết XML cho `sitemap.ts`, mà file đó không có trang mục lục. */
export function buildSitemap(entries: MetadataRoute.Sitemap): string {
  const urls = entries.map(({ url, lastModified, alternates }) => {
    const languages = Object.entries(alternates?.languages ?? {}).map(
      ([locale, href]) =>
        `<xhtml:link rel="alternate" hreflang="${locale}" href="${escapeXml(String(href))}"/>`,
    );
    const modified = lastModified
      ? `<lastmod>${new Date(lastModified).toISOString()}</lastmod>`
      : '';
    return `<url><loc>${escapeXml(url)}</loc>${languages.join('')}${modified}</url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset ${NAMESPACES}>${urls.join('\n')}</urlset>`;
}

/** Mục lục trỏ tới các sitemap con, mỗi sitemap tối đa 50.000 URL. */
export function buildSitemapIndex(urls: string[]): string {
  const items = urls.map((url) => `<sitemap><loc>${escapeXml(url)}</loc></sitemap>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex ${NAMESPACES}>${items.join('\n')}</sitemapindex>`;
}

export const xmlResponse = (xml: string) =>
  new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
