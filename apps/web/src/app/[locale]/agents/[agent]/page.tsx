import { agentDetailSchema, buildBreadcrumbJsonLd } from '@homes/shared';
import { ChevronLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { cache } from 'react';
import { AppLink } from '@/components/common/app-link';
import { Fact } from '@/components/common/fact';
import { JsonLd } from '@/components/common/json-ld';
import { AgentPortrait } from '@/features/agents/components/agent-portrait';
import { HomesByCity } from '@/features/listings/components/homes-by-city';
import { MessageAgent } from '@/features/listings/components/message-agent';
import { MoreAgentHomes } from '@/features/listings/components/more-agent-homes';
import { cityId } from '@/features/listings/group-by-city';
import { fetchAgentHomes } from '@/features/listings/queries';
import { toHttpError } from '@/lib/api/http-error';
import { publicApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { absoluteUrl, alternatesFor, SHARE_IMAGE } from '@/lib/seo';
import { cn, formatNumber, formatUsd } from '@/lib/utils';

type Props = PageProps<'/[locale]/agents/[agent]'>;

const NOT_FOUND = 404;
/** Cùng nhịp với trang danh sách agent, để số nhà ở hai nơi không lệch nhau. */
const REVALIDATE = 60;
/** Tên thành phố ở đầu trang; đủ hết ở phần nhà bên dưới. */
const HEADER_CITIES = 12;

/** Như trang nhà: dựng ở lượt xem đầu tiên rồi cache. */
export function generateStaticParams() {
  return [];
}

/** `slug` là `demo-agent-<id>`, và `id` không có gạch ngang. */
const getAgent = cache(async (slug: string) => {
  const id = slug.slice(slug.lastIndexOf('-') + 1);
  const { data, error, response } = await publicApi({
    revalidate: REVALIDATE,
    tags: ['agents', 'listings'],
  }).GET('/api/v1/agents/{id}', { params: { path: { id } } });
  if (response.status === NOT_FOUND) return null;
  if (!data) throw toHttpError(response.status, error);
  return agentDetailSchema.parse(data.data);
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

  const [{ t }, { data: homes, meta }] = await Promise.all([
    getT(locale),
    fetchAgentHomes(agent.id, undefined, publicApi({ revalidate: REVALIDATE, tags: ['listings'] })),
  ]);
  const prices = homes.map(({ priceUsd }) => priceUsd);
  const [from, to] = [
    agent.minPriceUsd ?? Math.min(...prices),
    agent.maxPriceUsd ?? Math.max(...prices),
  ].map(formatUsd);
  // Nhà của nơi nào nằm ở lô sau thì chưa có phần để nhảy tới.
  const onPage = new Set(homes.map(cityId));
  return (
    <div data-full-bleed="below-header" className="flex flex-col gap-10 pb-12 lg:gap-14 lg:pb-20">
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: t('agents.title'), url: absoluteUrl(locale, routes.agents) },
          { name: agent.name, url: absoluteUrl(locale, canonical) },
        ])}
      />
      <header className="on-brand gutter pt-2 pb-8 lg:pt-6 lg:pb-14">
        <AppLink
          href={localePath(locale, routes.agents)}
          className="-ms-1 inline-flex min-h-11 items-center gap-1 text-brand-muted hover:text-brand-fg"
        >
          <ChevronLeft aria-hidden className="size-5" />
          {t('agents.title')}
        </AppLink>
        <div className="mt-2 grid grid-cols-[6.5rem_minmax(0,1fr)] items-end gap-x-4 gap-y-6 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-x-8 lg:mt-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-x-14">
          <AgentPortrait
            name={agent.name}
            photoUrl={agent.photoUrl}
            alt={t('agents.photoAlt', { name: agent.name })}
            sizes="(min-width: 1024px) 272px, (min-width: 640px) 176px, 104px"
            className="aspect-[4/5] font-display text-city font-light sm:row-span-2"
            priority
          />
          <div className="min-w-0">
            <h1 className="font-display text-section font-light text-balance break-words">
              {agent.name}
            </h1>
            {agent.licenseNumber ? (
              <p className="mt-2 text-brand-muted">
                {t('agents.license', { number: agent.licenseNumber })}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-6 max-sm:col-span-2 lg:gap-8">
            {agent.bio ? <p className="max-w-[60ch] whitespace-pre-line">{agent.bio}</p> : null}
            {homes.length > 0 ? (
              <dl className="flex flex-wrap gap-x-10 gap-y-4 border-t border-brand-border pt-4">
                <Fact label={t('agents.homesLabel')}>
                  {formatNumber(Math.max(agent.homeCount, homes.length))}
                </Fact>
                <Fact label={t('agents.prices')}>
                  {from === to ? from : t('agents.range', { from, to })}
                </Fact>
                {agent.areas.length > 0 ? (
                  <Fact label={t('agents.areas')}>
                    {agent.areas.slice(0, HEADER_CITIES).map((area) => {
                      const id = cityId(area);
                      const look = '-my-2 me-4 inline-flex min-h-11 items-center last:me-0';
                      return onPage.has(id) ? (
                        <a
                          key={id}
                          href={`#${id}`}
                          className={cn(look, 'underline underline-offset-4')}
                        >
                          {area.city}
                        </a>
                      ) : (
                        <span key={id} className={look}>
                          {area.city}
                        </span>
                      );
                    })}
                  </Fact>
                ) : null}
              </dl>
            ) : null}
            {homes.length > 0 ? <MessageAgent name={agent.name} homes={homes} /> : null}
          </div>
        </div>
      </header>
      <section aria-labelledby="homes-title" className="flex flex-col gap-6 lg:gap-10">
        <h2 id="homes-title" className="gutter font-display text-city font-light text-balance">
          {t('agents.listedHomes', { name: agent.name })}
        </h2>
        {homes.length > 0 ? (
          <>
            <HomesByCity homes={homes} areas={agent.areas} locale={locale} t={t} />
            {meta.nextCursor ? <MoreAgentHomes agentId={agent.id} after={meta.nextCursor} /> : null}
          </>
        ) : (
          <p className="gutter text-text-muted">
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
