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

const WIDE = 'lg:col-span-4';
const NARROW = 'lg:col-span-2';

/** Bề rộng từng ô trên lưới sáu cột, theo số nhà, để hàng nào cũng đầy. */
const LAYOUTS: Record<number, string[]> = {
  1: ['lg:col-span-6'],
  2: [WIDE, NARROW],
  3: [NARROW, NARROW, NARROW],
  4: [WIDE, NARROW, NARROW, WIDE],
  5: [WIDE, NARROW, NARROW, NARROW, NARROW],
};

function Homes({ homes, t }: Pick<Props, 'homes' | 't'>) {
  if (!homes) {
    return <ErrorState title={t('search.errorTitle')} description={t('home.errorHint')} />;
  }
  if (homes.length === 0) {
    return <EmptyState title={t('home.emptyTitle')} description={t('home.emptyHint')} />;
  }
  const layout = LAYOUTS[homes.length];
  return (
    <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-6 lg:gap-y-13">
      {homes.map((home, index) => (
        <li
          key={home.id}
          className={cn(
            'min-w-0',
            // Hai cột mà số nhà lẻ: căn đầu chiếm cả hàng.
            index === 0 && homes.length % 2 === 1 && 'sm:max-lg:col-span-2',
            layout?.[index],
          )}
        >
          {/* Năm nhà thì ba căn cuối là hàng nhỏ. */}
          <HomeItem home={home} isLead={homes.length < 5 || index < 2} />
        </li>
      ))}
    </ul>
  );
}

function HomeItem({ home, isLead }: { home: ListingCard; isLead: boolean }) {
  return isLead ? (
    <HomeCard
      listing={home}
      photoClassName="lg:aspect-auto lg:h-[clamp(23.75rem,39vw,36.25rem)]"
      sizes="(min-width: 1024px) 60vw, 100vw"
    />
  ) : (
    <HomeCard listing={home} />
  );
}
