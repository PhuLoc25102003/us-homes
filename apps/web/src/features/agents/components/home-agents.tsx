import type { AgentSummary } from '@homes/shared';
import { AppLink } from '@/components/common/app-link';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { AgentRows } from './agent-rows';

const SHOWN = 3;

/** Phần agent ở trang chủ. Chưa có hồ sơ nào hoặc không tải được thì ẩn cả phần. */
export function HomeAgents({
  agents,
  locale,
  t,
}: {
  agents: AgentSummary[] | null;
  locale: Locale;
  t: Translate;
}) {
  if (!agents?.length) return null;
  return (
    <section aria-labelledby="agents-title" className="gutter pb-16 lg:pb-32">
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 lg:mb-12">
        <h2 id="agents-title" className="font-display text-section font-light text-balance">
          {t('agents.title')}
        </h2>
        {agents.length > SHOWN ? (
          <AppLink
            href={localePath(locale, routes.agents)}
            className="inline-flex min-h-11 items-center font-semibold underline underline-offset-6"
          >
            {t('agents.seeAll', { count: agents.length })}
          </AppLink>
        ) : null}
      </div>
      <AgentRows agents={agents.slice(0, SHOWN)} nameAs="h3" locale={locale} t={t} />
    </section>
  );
}
