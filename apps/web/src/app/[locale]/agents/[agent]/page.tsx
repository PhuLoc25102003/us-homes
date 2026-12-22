import { agentSchema, buildBreadcrumbJsonLd } from '@homes/shared';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { cache } from 'react';
import { AppLink } from '@/components/common/app-link';
import { JsonLd } from '@/components/common/json-ld';
import { AgentPortrait } from '@/features/agents/components/agent-portrait';
import { ListingCard } from '@/features/listings/components/listing-card';
import { ListingGrid } from '@/features/listings/components/listing-grid';
import { fetchAgentHomes } from '@/features/listings/queries';
import { toHttpError } from '@/lib/api/http-error';
import { publicApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { absoluteUrl, alternatesFor, SHARE_IMAGE } from '@/lib/seo';

type Props = PageProps<'/[locale]/agents/[agent]'>;

const NOT_FOUND = 404;

/** Như trang nhà: dựng ở lượt xem đầu tiên rồi cache. */
export function generateStaticParams() {
  return [];
}

/** `slug` là `demo-agent-<id>`, và `id` không có gạch ngang. */
const getAgent = cache(async (slug: string) => {
  const id = slug.slice(slug.lastIndexOf('-') + 1);
  const { data, error, response } = await publicApi({ revalidate: 300, tags: ['agents'] }).GET(
    '/api/v1/agents/{id}',
    { params: { path: { id } } },
  );
  if (response.status === NOT_FOUND) return null;
  if (!data) throw toHttpError(response.status, error);
  return agentSchema.parse(data.data);
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { agent: slug } = await params;
  const locale = await requireLocale(params);
  const agent = await getAgent(slug);
  if (!agent) return {};
  const { t } = await getT(locale);
  const description = agent.bio.slice(0, 160) || t('agents.description');
  return {
    title: agent.name,
    description,
    alternates: alternatesFor(locale, routes.agent(agent)),
    openGraph: {
      siteName: t('site.name'),
      type: 'profile',
      title: agent.name,
      description,
      images: [agent.photoUrl ?? SHARE_IMAGE],
    },
  };
}

export default async function AgentPage({ params }: Props) {
  const { agent: slug } = await params;
  const locale = await requireLocale(params);
  const agent = await getAgent(slug);
  if (!agent) notFound();

  // Đổi tên thì URL cũ dẫn về URL mới.
  const canonical = routes.agent(agent);
  if (canonical !== `/agents/${slug}`) permanentRedirect(localePath(locale, canonical));

  const [{ t }, homes] = await Promise.all([
    getT(locale),
    fetchAgentHomes(agent.id, publicApi({ revalidate: 300, tags: ['listings'] })),
  ]);
  return (
    <div className="flex flex-col gap-10 lg:gap-16">
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: t('agents.title'), url: absoluteUrl(locale, routes.agents) },
          { name: agent.name, url: absoluteUrl(locale, canonical) },
        ])}
      />
      <div className="flex flex-col gap-4">
        <AppLink
          href={localePath(locale, routes.agents)}
          className="inline-flex min-h-11 items-center self-start text-small text-text-muted underline"
        >
          {t('agents.title')}
        </AppLink>
        <header className="grid gap-6 sm:grid-cols-[14rem_minmax(0,1fr)] sm:items-end lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-12">
          <AgentPortrait
            name={agent.name}
            photoUrl={agent.photoUrl}
            alt={t('agents.photoAlt', { name: agent.name })}
            sizes="(min-width: 1024px) 320px, (min-width: 640px) 224px, 100vw"
            className="aspect-[4/5] font-display text-section font-light max-sm:max-w-64"
            priority
          />
          <div className="flex flex-col gap-3">
            <h1 className="font-display text-section font-light text-balance break-words">
              {agent.name}
            </h1>
            {agent.licenseNumber ? (
              <p className="text-text-muted">
                {t('agents.license', { number: agent.licenseNumber })}
              </p>
            ) : null}
            {agent.bio ? <p className="max-w-[65ch] whitespace-pre-line">{agent.bio}</p> : null}
          </div>
        </header>
      </div>
      <section aria-labelledby="homes-title" className="flex flex-col gap-6">
        <h2 id="homes-title" className="font-display text-city font-light text-balance">
          {t('agents.homes', { name: agent.name })}
        </h2>
        {homes.length > 0 ? (
          <ListingGrid>
            {homes.map((home) => (
              <li key={home.id}>
                <ListingCard listing={home} />
              </li>
            ))}
          </ListingGrid>
        ) : (
          <p className="text-text-muted">
            {t('agents.noHomes')}{' '}
            <AppLink href={localePath(locale, routes.homes)} className="underline">
              {t('agents.browse')}
            </AppLink>
          </p>
        )}
      </section>
    </div>
  );
}
