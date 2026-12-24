'use client';

import { SEARCH_GROUP_MAX, type SearchGroupHome, type SearchGroupMember } from '@homes/shared';
import { Heart } from 'lucide-react';
import { parseAsInteger, useQueryState } from 'nuqs';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { Pagination } from '@/components/common/pagination';
import { EmptyState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, joinNames } from '@/lib/utils';
import { useIsSaved, useSearchGroup, useSearchGroupHomes } from '../hooks';
import { GroupInvite } from './group-invite';
import { GroupLeave } from './group-leave';
import { ListingCard } from './listing-card';
import { INNER_CARD, ListingGrid, ListingGridSkeleton, ListingWithActions } from './listing-grid';

/** Trang tìm nhà chung: ai đang tìm cùng, và nhà của cả nhóm, căn cùng thích đứng trước. */
export function Together() {
  const { t } = useTranslation();
  const group = useSearchGroup();

  if (group.isPending) return <ListingGridSkeleton count={3} />;
  if (group.isError) {
    return <AccountError error={group.error} onRetry={() => void group.refetch()} />;
  }
  const members = group.data?.members ?? [];
  if (members.length < 2) {
    const state = members.length === 0 ? 'start' : 'alone';
    return (
      <EmptyState
        title={t(`together.${state}Title`)}
        description={t(`together.${state}Hint`)}
        action={<GroupInvite isFirst />}
      />
    );
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <ul aria-label={t('together.people')} className="flex flex-wrap gap-2">
          {members.map(({ name, isMe }, index) => (
            <li
              key={index}
              className="flex min-h-9 max-w-full items-center rounded-full bg-primary-soft px-4 font-medium text-primary"
            >
              <span className="truncate">{isMe ? t('together.you') : name}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-2">
          {members.length < SEARCH_GROUP_MAX ? <GroupInvite isFirst={false} /> : null}
          <GroupLeave />
        </div>
      </div>
      <GroupHomes size={members.length} />
    </>
  );
}

function GroupHomes({ size }: { size: number }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const [page, setPage] = useQueryState(
    'page',
    parseAsInteger.withDefault(1).withOptions({ history: 'push', scroll: true }),
  );
  const homes = useSearchGroupHomes(Math.max(1, page));

  if (homes.isPending) return <ListingGridSkeleton count={3} />;
  if (homes.isError) {
    return <AccountError error={homes.error} onRetry={() => void homes.refetch()} />;
  }
  const { data, meta } = homes.data;
  if (data.length === 0) {
    return (
      <EmptyState
        title={t('together.emptyTitle')}
        description={t('together.emptyHint')}
        action={
          <Button asChild>
            <AppLink href={toPath(routes.homes)}>{t('together.browse')}</AppLink>
          </Button>
        }
      />
    );
  }
  return (
    <div
      aria-busy={homes.isPlaceholderData || undefined}
      className="flex flex-col gap-4 transition-opacity aria-busy:opacity-60"
    >
      <ListingGrid>
        {data.map((home) => (
          <ListingWithActions
            key={home.id}
            card={<ListingCard listing={home} className={INNER_CARD} />}
          >
            <SavedBy home={home} size={size} />
          </ListingWithActions>
        ))}
      </ListingGrid>
      <Pagination meta={meta} onPage={(next) => void setPage(next)} />
    </div>
  );
}

/** Phần của mình lấy theo trái tim trên thẻ, nên bấm tim là câu này đổi ngay. */
function SavedBy({ home, size }: { home: SearchGroupHome; size: number }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const isMine = useIsSaved(home.id);
  const others = home.savedBy.filter(({ isMe }: SearchGroupMember) => !isMe);
  const names = [...(isMine ? [t('together.youInline')] : []), ...others.map(({ name }) => name)];
  const isAll = names.length === size;
  return (
    <p
      className={cn(
        'flex min-h-11 min-w-0 items-center gap-2 px-2',
        isAll ? 'font-medium text-primary' : 'text-text-muted',
      )}
    >
      {isAll ? <Heart aria-hidden className="size-5 shrink-0 fill-current" /> : null}
      <span className="min-w-0 break-words">
        {isAll
          ? t('together.savedByAll')
          : names.length > 0
            ? t('together.savedBy', { names: joinNames(names, locale) })
            : t('together.savedByNobody')}
      </span>
    </p>
  );
}
