import type { ListingCard } from '@homes/shared';
import { AppLink } from '@/components/common/app-link';
import { EmptyState, ErrorState } from '@/components/common/state-views';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { ListingCard as HomeCard } from './listing-card';

interface Props {
  /** `null` khi không tải được. */
  homes: ListingCard[] | null;
  totalHomes: number | null;
  locale: Locale;
  t: Translate;
}

/** Vài nhà mới nhất: ảnh lớn bo góc, cùng kiểu thẻ với trang tìm nhà. */
export function NewestHomes({ homes, totalHomes, locale, t }: Props) {
  return (
    <section aria-labelledby="newest" className="gutter">
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <h2 id="newest" className="font-display text-city font-light text-balance">
          {t('home.newest')}
        </h2>
        <AppLink
          href={localePath(locale, routes.homes)}
          className="inline-flex min-h-11 items-center font-medium underline underline-offset-6"
        >
          {totalHomes ? t('home.seeAllCount', { count: totalHomes }) : t('home.seeAll')}
        </AppLink>
      </div>
      <Homes homes={homes} t={t} />
    </section>
  );
}

/** Các căn sau căn đầu, trên màn rộng: một hàng đầy, bốn căn thì bốn cột. */
const COLUMNS: Record<number, string> = {
  1: 'lg:grid-cols-1',
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
};

/** Căn mới nhất một ảnh rộng hết trang, các căn còn lại một hàng bên dưới. Điện thoại vuốt ngang hàng đó. */
function Homes({ homes, t }: Pick<Props, 'homes' | 't'>) {
  if (!homes) {
    return <ErrorState title={t('search.errorTitle')} description={t('home.errorHint')} />;
  }
  const [lead, ...rest] = homes;
  if (!lead) {
    return <EmptyState title={t('home.emptyTitle')} description={t('home.emptyHint')} />;
  }
  return (
    <div className="flex flex-col gap-8 lg:gap-13">
      <HomeCard
        listing={lead}
        photoClassName="sm:aspect-auto sm:h-[clamp(22rem,44vw,40rem)]"
        sizes="(min-width: 1440px) 82rem, 92vw"
      />
      {rest.length > 0 ? (
        <ul
          className={cn(
            'grid gap-x-6 gap-y-10 sm:grid-cols-2',
            COLUMNS[rest.length] ?? 'lg:grid-cols-4',
            'max-sm:-mx-(--gutter) max-sm:flex max-sm:snap-x max-sm:scroll-px-(--gutter) max-sm:gap-5 max-sm:overflow-x-auto max-sm:px-(--gutter) max-sm:py-1 max-sm:[scrollbar-width:none]',
          )}
        >
          {rest.map((home) => (
            <li
              key={home.id}
              className="min-w-0 max-sm:w-[min(20rem,80vw)] max-sm:shrink-0 max-sm:snap-start"
            >
              <HomeCard
                listing={home}
                sizes={`(min-width: 1024px) ${Math.ceil(100 / rest.length)}vw, (min-width: 640px) 50vw, 80vw`}
              />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
