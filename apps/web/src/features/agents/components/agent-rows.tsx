import type { AgentSummary } from '@homes/shared';
import Image from 'next/image';
import { AppLink } from '@/components/common/app-link';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { AgentPortrait } from './agent-portrait';

interface Props {
  agents: AgentSummary[];
  /** Cấp tiêu đề của tên, để thứ bậc trong trang liền mạch. */
  nameAs: 'h2' | 'h3';
  /** Số hàng nhìn thấy. Hàng sau vẫn có trong HTML để máy tìm kiếm đi theo link. */
  shown?: number;
  /** Danh sách đứng ngay đầu trang: ảnh hàng đầu tải ngay, không đợi như các hàng dưới. */
  isFirstOnPage?: boolean;
  locale: Locale;
  t: Translate;
}

/** Mỗi agent một hàng: người, nơi họ bán và ảnh những căn nhà họ đang bán. */
export function AgentRows({
  agents,
  nameAs: Name,
  shown = agents.length,
  isFirstOnPage = false,
  locale,
  t,
}: Props) {
  return (
    <ul className="border-t border-border">
      {agents.map((agent, position) => (
        <li
          key={agent.id}
          hidden={position >= shown}
          className="group/agent relative grid gap-4 border-b border-border py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12 lg:py-8 [&[hidden]]:hidden"
        >
          <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-8">
            <AgentPortrait
              name={agent.name}
              photoUrl={agent.photoUrl}
              alt={t('agents.photoAlt', { name: agent.name })}
              sizes="(min-width: 1024px) 176px, 88px"
              priority={isFirstOnPage && position === 0}
              className="aspect-[4/5] self-start rounded-xl font-display text-city font-light"
            />
            <div className="flex min-w-0 flex-col">
              <Name className="font-display text-h1 font-light tracking-tight text-balance break-words lg:text-city">
                {/* Vùng bấm phủ cả hàng, nhưng tên đọc được chỉ là tên người. */}
                <AppLink
                  href={localePath(locale, routes.agent(agent))}
                  className="decoration-1 underline-offset-6 group-hover/agent:underline after:absolute after:inset-0"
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
                <p className="mt-3 line-clamp-2 max-w-[45ch] text-text-muted max-lg:hidden">
                  {agent.bio}
                </p>
              ) : null}
              {agent.homeCount > 0 ? (
                <p className="mt-2 lg:mt-auto lg:pt-3">
                  <span className="font-semibold">
                    {t('agents.forSale', { count: agent.homeCount })}
                  </span>
                  <span className="line-clamp-1 text-text-muted">
                    {agent.areas.map(({ city }) => city).join(', ')}
                  </span>
                </p>
              ) : null}
            </div>
          </div>
          {agent.homePhotos.length > 0 ? (
            <div className="flex h-24 gap-1.5 overflow-clip rounded-2xl sm:h-40 lg:gap-2 lg:h-full lg:min-h-55">
              {agent.homePhotos.map((url, index) => (
                <div
                  key={`${index}-${url}`}
                  className="relative flex-1 overflow-hidden bg-surface-muted first:flex-[1.8]"
                >
                  <Image
                    src={url}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 26vw, 50vw"
                    priority={isFirstOnPage && position === 0 && index === 0}
                    className="object-cover"
                  />
                </div>
              ))}
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
