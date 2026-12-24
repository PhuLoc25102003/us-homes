import type { Brokerage } from '@homes/shared';
import { AppLink } from '@/components/common/app-link';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

interface Props {
  /** Công ty môi giới có giấy phép đứng tên trang, `null` khi chưa có. */
  brokerage: Brokerage | null;
  locale: Locale;
  t: Translate;
}

const LINKS = [
  [routes.privacy, 'legal.privacy'],
  [routes.terms, 'legal.terms'],
  [routes.privacyChoices, 'legal.choices'],
] as const;

/** Ở trang dùng hết bề ngang (khu làm việc, tìm nhà) thì thành một hàng mỏng, thẳng mép với nội dung. */
export function SiteFooter({ brokerage, locale, t }: Props) {
  const license = brokerage?.licenseNumber
    ? t('footer.license', { state: brokerage.licenseState ?? '', number: brokerage.licenseNumber })
    : null;
  return (
    <footer className="gutter print:hidden group-has-[[data-full-bleed=wide]]/body:border-t group-has-[[data-full-bleed=wide]]/body:border-border group-has-[[data-full-bleed=wide]]/body:bg-surface group-has-[[data-full-bleed=wide]]/body:px-4 group-has-[[data-full-bleed=wide]]/body:lg:px-6 mt-12 text-small group-has-[[data-full-bleed]]/body:mt-0 max-lg:group-has-[[data-bottom-nav]]/body:pb-20">
      <div className="flex flex-col gap-x-16 gap-y-6 border-t border-border py-10 lg:flex-row lg:justify-between group-has-[[data-full-bleed=wide]]/body:items-center group-has-[[data-full-bleed=wide]]/body:gap-y-1 group-has-[[data-full-bleed=wide]]/body:border-t-0 group-has-[[data-full-bleed=wide]]/body:py-3 group-has-[[data-full-bleed=wide]]/body:max-lg:items-start">
        <div className="flex flex-col gap-3 group-has-[[data-full-bleed=wide]]/body:flex-row group-has-[[data-full-bleed=wide]]/body:flex-wrap group-has-[[data-full-bleed=wide]]/body:gap-x-6 group-has-[[data-full-bleed=wide]]/body:gap-y-1">
          <p className="text-h2 font-bold tracking-tight group-has-[[data-full-bleed=wide]]/body:hidden">
            {t('site.name')}
          </p>
          {brokerage ? (
            <p className="text-body group-has-[[data-full-bleed=wide]]/body:text-small [unicode-bidi:isolate]">
              {[brokerage.name, license].filter(Boolean).join(', ')}
            </p>
          ) : null}
          <p className="text-text-muted [unicode-bidi:isolate]">
            <bdi>
              © {new Date().getFullYear()} {t('site.name')}.
            </bdi>{' '}
            {t('footer.rights')} {t('footer.equal')}.
          </p>
        </div>
        <ul className="flex flex-col gap-x-8 sm:flex-row sm:flex-wrap">
          {LINKS.map(([path, key]) => (
            <li key={path}>
              <AppLink
                href={localePath(locale, path)}
                className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
              >
                {t(key)}
              </AppLink>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
