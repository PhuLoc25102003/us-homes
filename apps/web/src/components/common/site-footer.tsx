import type { Brokerage, ListingArea } from '@homes/shared';
import Image from 'next/image';
import { AppLink } from '@/components/common/app-link';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { formatNumber } from '@/lib/utils';

interface Props {
  /** Công ty môi giới có giấy phép đứng tên trang, `null` khi chưa có. */
  brokerage: Brokerage | null;
  /** Nơi đang có nhà bán, nhiều nhà trước. */
  areas: Pick<ListingArea, 'city' | 'state' | 'count'>[];
  locale: Locale;
  t: Translate;
}

/** Ảnh mẫu, thay bằng ảnh thật của khách trước khi lên production để khách khỏi tưởng căn này đang bán. Nguồn: docs/design/assets/CREDITS.md. */
const PHOTO = '/images/demo/house-dusk.jpg';

const LEGAL = [
  [routes.privacy, 'legal.privacy'],
  [routes.terms, 'legal.terms'],
  [routes.privacyChoices, 'legal.choices'],
] as const;

/** Đủ một cột; còn lại xem ở `/areas`. */
const CITIES = 4;

const LINK =
  'inline-flex min-h-11 items-center gap-2 py-1.5 leading-snug underline-offset-4 hover:underline';

interface Column {
  title: string;
  links: { path: string; label: string; count?: number }[];
}

function columnsOf({ areas, t }: Pick<Props, 'areas' | 't'>): Column[] {
  const cities: Column = {
    title: t('area.allTitle'),
    links: [
      ...areas.slice(0, CITIES).map(({ city, state, count }) => ({
        path: routes.area(state, city),
        label: city,
        count,
      })),
      { path: routes.areas, label: t('footer.allAreas') },
    ],
  };
  return [
    {
      title: t('nav.buy'),
      links: [
        { path: routes.homes, label: t('search.title') },
        { path: routes.openHousesThisWeekend, label: t('footer.openHouses') },
        { path: routes.agents, label: t('nav.agents') },
      ],
    },
    // Chỉ bán ở một thành phố thì cột này không giúp được gì.
    ...(areas.length > 1 ? [cities] : []),
    {
      title: t('nav.sell'),
      links: [
        { path: routes.sell, label: t('footer.sellYours') },
        { path: routes.sales, label: t('mySale.title') },
      ],
    },
    {
      title: t('footer.account'),
      links: [
        { path: routes.savedHomes, label: t('nav.saved') },
        { path: routes.sentMessages, label: t('sent.title') },
        { path: routes.settings, label: t('footer.settings') },
      ],
    },
  ];
}

/** Ngôi nhà lúc lên đèn, bãi cỏ tối dần thành nền của chân trang, rồi tới các cột link. */
function FooterBody({ areas, locale, t }: Omit<Props, 'brokerage'>) {
  return (
    <div className="slim-footer:hidden">
      <div className="absolute inset-x-0 top-0 h-[clamp(17rem,36vw,32rem)]">
        <Image
          src={PHOTO}
          alt=""
          fill
          // Ảnh ngang phủ khung cao trên màn dọc: tải theo chiều cao, nếu không sẽ mờ.
          sizes="(min-width: 640px) 100vw, 26rem"
          className="object-cover object-[66%_62%]"
        />
        <div className="absolute inset-0 bg-linear-to-b from-brand/0 from-45% via-brand/70 via-78% to-brand to-97%" />
      </div>
      <p className="relative max-w-[16ch] pt-[clamp(13.5rem,30.5vw,27rem)] font-display text-city font-light text-balance lg:max-w-none">
        {t('footer.title')}
      </p>
      <nav
        aria-label={t('footer.label')}
        className="relative grid grid-cols-2 gap-x-6 gap-y-8 pt-8 pb-10 lg:flex lg:justify-between lg:gap-x-12 lg:pt-10 lg:pb-12"
      >
        {columnsOf({ areas, t }).map(({ title, links }) => (
          <div key={title}>
            <h2 className="text-small text-brand-muted">{title}</h2>
            <ul className="mt-1 text-body">
              {links.map(({ path, label, count }) => (
                <li key={path}>
                  <AppLink href={localePath(locale, path)} className={LINK}>
                    {label}
                    {count === undefined ? null : (
                      <span className="text-small text-brand-muted">
                        <span aria-hidden>{formatNumber(count)}</span>
                        <span className="sr-only">{t('search.count', { count })}</span>
                      </span>
                    )}
                  </AppLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}

/**
 * Trang mở đầu bằng ảnh ban ngày thì khép lại bằng ảnh lúc lên đèn, cùng kiểu tấm bo góc cách mép màn
 * hình 8 px. Trang dùng hết bề ngang và trang đăng nhập (`slim-footer`) chỉ còn hàng pháp lý.
 */
export function SiteFooter({ brokerage, areas, locale, t }: Props) {
  const license = brokerage?.licenseNumber
    ? t('footer.license', { state: brokerage.licenseState ?? '', number: brokerage.licenseNumber })
    : null;
  return (
    <footer className="mt-12 p-2 text-small group-has-[[data-full-bleed]]/body:mt-0 group-has-[[data-full-bleed=wide]]/body:border-t group-has-[[data-full-bleed=wide]]/body:border-border group-has-[[data-full-bleed=wide]]/body:bg-surface group-has-[[data-full-bleed=wide]]/body:p-0 max-lg:group-has-[[data-bottom-nav]]/body:pb-(--above-bottom-nav) print:hidden">
      <div className="gutter relative overflow-hidden rounded-2xl bg-brand text-brand-fg [--focus:var(--highlight)] slim-footer:rounded-none slim-footer:bg-transparent slim-footer:text-text slim-footer:[--focus:var(--primary)] group-has-[[data-full-bleed=wide]]/body:px-4 group-has-[[data-full-bleed=wide]]/body:lg:px-6">
        <FooterBody areas={areas} locale={locale} t={t} />
        <div className="relative flex flex-col gap-x-16 gap-y-3 border-t border-brand-border/50 py-6 slim-footer:gap-y-1 slim-footer:border-t-0 slim-footer:py-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            {brokerage ? (
              <p className="font-medium [unicode-bidi:isolate]">
                {[brokerage.name, license].filter(Boolean).join(', ')}
              </p>
            ) : null}
            <p className="text-brand-muted slim-footer:text-text-muted [unicode-bidi:isolate]">
              <bdi>
                © {new Date().getFullYear()} {t('site.name')}.
              </bdi>{' '}
              {t('footer.rights')} {t('footer.equal')}.
            </p>
          </div>
          <ul className="flex flex-wrap gap-x-6 lg:gap-x-8">
            {LEGAL.map(([path, key]) => (
              <li key={path}>
                <AppLink href={localePath(locale, path)} className={LINK}>
                  {t(key)}
                </AppLink>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
