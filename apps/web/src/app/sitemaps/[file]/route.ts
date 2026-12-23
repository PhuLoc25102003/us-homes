import type { MetadataRoute } from 'next';
import { fetchAgents } from '@/features/agents/queries';
import { fetchSitemapAreas, fetchSitemapHomes } from '@/features/listings/queries';
import { publicApi } from '@/lib/api/server';
import { LOCALES } from '@/lib/i18n/config';
import { routes } from '@/lib/routes';
import { absoluteUrl } from '@/lib/seo';
import { buildSitemap, xmlResponse } from '@/lib/sitemap';

const HOMES_FILE = /^homes-(\d{1,4})\.xml$/;

/** Mỗi ngôn ngữ một URL, trỏ qua lại với nhau. */
const inEveryLocale = (path: string, lastModified?: string): MetadataRoute.Sitemap => {
  const languages = Object.fromEntries(LOCALES.map((item) => [item, absoluteUrl(item, path)]));
  return LOCALES.map((locale) => ({
    url: absoluteUrl(locale, path),
    lastModified,
    alternates: { languages },
  }));
};

export async function GET(_request: Request, { params }: RouteContext<'/sitemaps/[file]'>) {
  const { file } = await params;
  const api = publicApi({ revalidate: 3600, tags: ['listings'] });

  if (file === 'pages.xml') {
    const [areas, agents] = await Promise.all([
      fetchSitemapAreas(api),
      fetchAgents(publicApi({ revalidate: 3600, tags: ['agents'] })),
    ]);
    const paths = [
      routes.home,
      routes.homes,
      routes.sell,
      routes.agents,
      routes.areas,
      ...(agents ?? []).map((agent) => routes.agent(agent)),
      ...areas.map(({ state, city, zip }) => routes.area(state, city, zip ?? undefined)),
    ];
    return xmlResponse(buildSitemap(paths.flatMap((path) => inEveryLocale(path))));
  }

  const page = HOMES_FILE.exec(file)?.[1];
  const homes = page ? (await fetchSitemapHomes(Number(page), api)).data : [];
  if (homes.length === 0) return new Response(null, { status: 404 });
  return xmlResponse(
    buildSitemap(homes.flatMap((home) => inEveryLocale(routes.listing(home), home.updatedAt))),
  );
}
