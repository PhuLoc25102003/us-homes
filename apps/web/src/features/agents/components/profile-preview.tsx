'use client';

import type { AgentProfile } from '@homes/shared';
import { ArrowUpRight, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { FRAME } from '@/components/common/frame';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useMe } from '@/lib/use-me';
import { cn } from '@/lib/utils';
import { AgentPortrait } from './agent-portrait';

interface Props {
  profile: AgentProfile;
  /** Chữ đang gõ, chưa chắc đã lưu. */
  draft: { name: string; licenseNumber: string; bio: string };
  /** Đưa con trỏ tới ô còn trống. */
  onFill: (field: 'licenseNumber' | 'bio') => void;
}

const TODO =
  'flex min-h-11 w-full cursor-pointer items-center gap-3 py-2 text-start text-small underline-offset-4 hover:underline';

/** Đầu trang công khai của agent, thu nhỏ, và những gì còn thiếu. */
export function ProfilePreview({ profile, draft, onFill }: Props) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const { data: me } = useMe();
  const { photoUrl, isPublished, canUploadPhoto } = profile;
  const license = draft.licenseNumber.trim();
  const bio = draft.bio.trim();
  const lacksPhoto = !photoUrl && canUploadPhoto;
  const plus = <Plus aria-hidden className="size-5 shrink-0 text-primary" />;
  return (
    <aside aria-labelledby="preview" className="flex flex-col gap-4">
      <div className={FRAME}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-4">
          <h2 id="preview" className="font-semibold">
            {t('profile.preview')}
          </h2>
          <span
            className={cn(
              'rounded-full px-2.5 py-1 text-tiny font-medium',
              isPublished ? 'bg-primary-soft text-primary' : 'bg-surface-muted text-text-muted',
            )}
          >
            {t(isPublished ? 'users.shown' : 'users.hidden')}
          </span>
        </div>
        <div className="on-brand p-5">
          <div className="grid grid-cols-[7rem_minmax(0,1fr)] items-end gap-4">
            <AgentPortrait
              name={draft.name}
              photoUrl={photoUrl}
              alt=""
              sizes="112px"
              className="aspect-[4/5] font-display text-h1 font-light"
            />
            <div className="min-w-0">
              <p className="font-display text-h1 font-light text-balance break-words">
                {draft.name}
              </p>
              {license ? (
                <p className="mt-1 text-small break-words text-brand-muted">
                  {t('agents.license', { number: license })}
                </p>
              ) : null}
            </div>
          </div>
          {bio ? (
            <p className="mt-4 line-clamp-6 text-small break-words whitespace-pre-line">{bio}</p>
          ) : null}
        </div>
        {isPublished && me ? (
          <div className="p-3">
            <Button asChild variant="ghost" className="w-full">
              <AppLink href={toPath(routes.agent({ id: me.id, name: profile.name }))}>
                {t('profile.openPage')}
                <ArrowUpRight aria-hidden className="size-5 rtl:-scale-x-100" />
              </AppLink>
            </Button>
          </div>
        ) : null}
      </div>
      {lacksPhoto || !license || !bio ? (
        <section aria-labelledby="missing" className={cn(FRAME, 'px-5 py-4')}>
          <h2 id="missing" className="font-semibold">
            {t('profile.missing')}
          </h2>
          <ul className="mt-1">
            {lacksPhoto ? (
              <li>
                <a href="#profile-photo" className={TODO}>
                  {plus}
                  {t('profile.missingPhoto')}
                </a>
              </li>
            ) : null}
            {license ? null : (
              <li>
                <button type="button" className={TODO} onClick={() => onFill('licenseNumber')}>
                  {plus}
                  {t('profile.missingLicense')}
                </button>
              </li>
            )}
            {bio ? null : (
              <li>
                <button type="button" className={TODO} onClick={() => onFill('bio')}>
                  {plus}
                  {t('profile.missingBio')}
                </button>
              </li>
            )}
          </ul>
        </section>
      ) : null}
    </aside>
  );
}
