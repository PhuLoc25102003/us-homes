import type { Agent } from '@homes/shared';
import Image from 'next/image';
import type { Translate } from '@/lib/i18n/server';

interface Props {
  agents: Agent[];
  /** Cấp tiêu đề của tên, để thứ bậc trong trang liền mạch. */
  nameAs: 'h2' | 'h3';
  t: Translate;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('');

export function AgentGrid({ agents, nameAs: Name, t }: Props) {
  return (
    <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
      {agents.map(({ id, name, photoUrl, bio, licenseNumber }) => (
        <li key={id}>
          <div className="relative aspect-[4/5] overflow-hidden bg-surface-muted">
            {photoUrl ? (
              <Image
                src={photoUrl}
                alt={t('agents.photoAlt', { name })}
                fill
                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                className="object-cover"
              />
            ) : (
              <span
                aria-hidden
                className="absolute inset-0 grid place-items-center font-display text-section font-light text-text-muted"
              >
                {initials(name)}
              </span>
            )}
          </div>
          <Name className="mt-5 text-h2 font-medium tracking-tight">{name}</Name>
          {licenseNumber ? (
            <p className="mt-1 text-small text-text-muted">
              {t('agents.license', { number: licenseNumber })}
            </p>
          ) : null}
          {bio ? <p className="mt-3 max-w-[45ch] text-text-muted">{bio}</p> : null}
        </li>
      ))}
    </ul>
  );
}
