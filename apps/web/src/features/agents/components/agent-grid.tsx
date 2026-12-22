import type { Agent } from '@homes/shared';
import { AppLink } from '@/components/common/app-link';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { AgentPortrait } from './agent-portrait';

interface Props {
  agents: Agent[];
  /** Cấp tiêu đề của tên, để thứ bậc trong trang liền mạch. */
  nameAs: 'h2' | 'h3';
  locale: Locale;
  t: Translate;
}

export function AgentGrid({ agents, nameAs: Name, locale, t }: Props) {
  return (
    <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
      {agents.map((agent) => (
        <li key={agent.id} className="group/agent relative">
          <AgentPortrait
            name={agent.name}
            photoUrl={agent.photoUrl}
            alt={t('agents.photoAlt', { name: agent.name })}
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="aspect-[4/5] font-display text-section font-light"
          />
          <Name className="mt-5 text-h2 font-medium tracking-tight">
            {/* Vùng bấm phủ cả ảnh lẫn chữ, nhưng tên đọc được chỉ là tên người. */}
            <AppLink
              href={localePath(locale, routes.agent(agent))}
              className="underline-offset-6 group-hover/agent:underline after:absolute after:inset-0"
            >
              {agent.name}
            </AppLink>
          </Name>
          {agent.licenseNumber ? (
            <p className="mt-1 text-small text-text-muted">
              {t('agents.license', { number: agent.licenseNumber })}
            </p>
          ) : null}
          {agent.bio ? (
            <p className="mt-3 line-clamp-4 max-w-[45ch] text-text-muted">{agent.bio}</p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
