import { cn } from '@/lib/utils';
import { SHEET } from '@/components/common/frame';
import type { ListingDetail } from '@homes/shared';
import { AppLink } from '@/components/common/app-link';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { AgentPortrait } from './agent-portrait';

/** Thẻ nhỏ của agent ở trang nhà. Agent chưa đăng hồ sơ thì không có thẻ. */
export function AgentCard({
  agent,
  locale,
  t,
}: {
  agent: ListingDetail['agent'];
  locale: Locale;
  t: Translate;
}) {
  if (!agent) return null;
  const { id, displayName: name, photoUrl, licenseNumber } = agent;
  return (
    <AppLink
      href={localePath(locale, routes.agent({ id, name }))}
      className={cn(
        SHEET,
        'flex items-center gap-4 sm:p-6 transition-colors hover:bg-surface-muted',
      )}
    >
      <AgentPortrait
        name={name}
        photoUrl={photoUrl}
        alt=""
        sizes="64px"
        className="size-16 shrink-0 rounded-full"
      />
      <span className="min-w-0">
        <span className="block text-small text-text-muted">{t('agents.listedBy')}</span>
        <span className="block font-semibold break-words">{name}</span>
        {licenseNumber ? (
          <span className="block text-small text-text-muted">
            {t('agents.license', { number: licenseNumber })}
          </span>
        ) : null}
      </span>
    </AppLink>
  );
}
