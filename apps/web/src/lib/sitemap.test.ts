import { describe, expect, it } from 'vitest';
import { buildSitemap, buildSitemapIndex } from './sitemap';

const parse = (xml: string) => new DOMParser().parseFromString(xml, 'application/xml');
const texts = (xml: string, tag: string) =>
  [...parse(xml).getElementsByTagName(tag)].map((node) => node.textContent);

describe('sitemap', () => {
  it('ghi địa chỉ, ngày sửa và bản dịch', () => {
    const xml = buildSitemap([
      {
        url: 'https://homes.test/a?x=1&y=2',
        lastModified: '2026-12-22T00:00:00.000Z',
        alternates: { languages: { es: 'https://homes.test/es/a' } },
      },
      { url: 'https://homes.test/b' },
    ]);
    expect(texts(xml, 'loc')).toEqual(['https://homes.test/a?x=1&y=2', 'https://homes.test/b']);
    expect(texts(xml, 'lastmod')).toEqual(['2026-12-22T00:00:00.000Z']);
    const link = parse(xml).getElementsByTagName('xhtml:link')[0];
    expect(link?.getAttribute('hreflang')).toBe('es');
    expect(link?.getAttribute('href')).toBe('https://homes.test/es/a');
  });

  it('mục lục liệt kê các sitemap con', () => {
    const xml = buildSitemapIndex(['https://homes.test/sitemaps/pages.xml']);
    expect(parse(xml).documentElement.tagName).toBe('sitemapindex');
    expect(texts(xml, 'loc')).toEqual(['https://homes.test/sitemaps/pages.xml']);
  });
});
