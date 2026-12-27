import type { AgentSummary } from '@homes/shared';
import { AppLink } from '@/components/common/app-link';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { AgentPortrait } from './agent-portrait';

const SHOWN = 3;
/** Quá số này thì chỉ nêu vài nơi đầu rồi ghi còn bao nhiêu. */
const ALL_CITIES = 3;
const FIRST_CITIES = 2;

function citiesOf({ areas }: AgentSummary, t: Translate) {
  const cities = areas.map(({ city }) => city);
  if (cities.length <= ALL_CITIES) return cities.join(', ');
  return t('home.agentCities', {
    cities: cities.slice(0, FIRST_CITIES).join(', '),
    count: cities.length - FIRST_CITIES,
  });
}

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
    <section aria-labelledby="agents-title" className="gutter">
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <h2 id="agents-title" className="font-display text-city font-light text-balance">
          {t('home.agents')}
        </h2>
        {agents.length > SHOWN ? (
          <AppLink
            href={localePath(locale, routes.agents)}
            className="inline-flex min-h-11 items-center font-medium underline underline-offset-6"
          >
            {t('agents.seeAll', { count: agents.length })}
          </AppLink>
        ) : null}
      </div>
      <ul className="grid gap-8 md:grid-cols-3">
        {agents.slice(0, SHOWN).map((agent) => (
          <li key={agent.id} className="group/agent relative flex items-center gap-5">
            <AgentPortrait
              name={agent.name}
              photoUrl={agent.photoUrl}
              alt={t('agents.photoAlt', { name: agent.name })}
              sizes="96px"
              className="h-29 w-24 shrink-0 rounded-xl font-display text-h1 font-light"
            />
            <div className="min-w-0">
              <h3 className="font-display text-h2 font-light break-words">
                {/* Vùng bấm phủ cả ô, nhưng tên đọc được chỉ là tên người. */}
                <AppLink
                  href={localePath(locale, routes.agent(agent))}
                  className="decoration-1 underline-offset-4 group-hover/agent:underline after:absolute after:inset-0"
                >
                  {agent.name}
                </AppLink>
              </h3>
              {agent.areas.length > 0 ? (
                <p className="text-balance text-text-muted">{citiesOf(agent, t)}</p>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
