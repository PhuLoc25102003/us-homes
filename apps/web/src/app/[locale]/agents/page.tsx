import type { Metadata } from 'next';
import { EmptyState, ErrorState } from '@/components/common/state-views';
import { AgentDirectory } from '@/features/agents/components/agent-directory';
import { fetchAgents } from '@/features/agents/queries';
import { publicApi } from '@/lib/api/server';
import type { Locale } from '@/lib/i18n/config';
import { requireLocale } from '@/lib/i18n/params';
import { getT, type Translate } from '@/lib/i18n/server';
import { routes } from '@/lib/routes';
import { alternatesFor } from '@/lib/seo';

/** Như trang chủ: trang dựng lúc API lỗi tự sửa sau khoảng một phút. */
export const revalidate = 60;

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/agents'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return {
    title: t('agents.title'),
    description: t('agents.description'),
    alternates: alternatesFor(locale, routes.agents),
  };
}

export default async function AgentsPage({ params }: PageProps<'/[locale]/agents'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return (
    <div className="flex flex-col gap-6 lg:gap-10 lg:py-10">
      <h1 className="font-display text-section font-light text-balance">{t('agents.title')}</h1>
      <Agents locale={locale} t={t} />
    </div>
  );
}

async function Agents({ locale, t }: { locale: Locale; t: Translate }) {
  const agents = await fetchAgents(publicApi({ revalidate, tags: ['agents', 'listings'] }));
  if (!agents) {
    return <ErrorState title={t('agents.errorTitle')} description={t('home.errorHint')} />;
  }
  if (agents.length === 0) {
    return <EmptyState title={t('agents.emptyTitle')} description={t('agents.emptyHint')} />;
  }
  return <AgentDirectory agents={agents} locale={locale} />;
}
