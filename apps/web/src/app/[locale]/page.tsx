import type { Metadata } from 'next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { alternatesFor } from '@/lib/seo';

/** Thành phố gợi ý trên trang chủ. Thay bằng dữ liệu thật khi có số liệu. */
const POPULAR: ReadonlyArray<readonly [state: string, city: string, label: string]> = [
  ['ca', 'san-jose', 'San Jose, CA'],
  ['tx', 'austin', 'Austin, TX'],
  ['wa', 'seattle', 'Seattle, WA'],
  ['fl', 'miami', 'Miami, FL'],
];

export async function generateMetadata({ params }: PageProps<'/[locale]'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  return { alternates: alternatesFor(locale, routes.home) };
}

export default async function HomePage({ params }: PageProps<'/[locale]'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return (
    <div className="flex flex-col gap-8 py-8">
      <section className="flex max-w-xl flex-col gap-4">
        <h1 className="text-h1 font-semibold">{t('home.title')}</h1>
        <p className="text-text-muted">{t('home.subtitle')}</p>
        {/* Form HTML thường (GET): chạy cả khi chưa có JS. */}
        <form
          action={localePath(locale, routes.homes)}
          role="search"
          className="flex flex-col gap-2 sm:flex-row"
        >
          <label className="sr-only" htmlFor="home-city">
            {t('filters.city')}
          </label>
          <Input
            id="home-city"
            name="city"
            placeholder={t('home.placeholder')}
            autoComplete="off"
          />
          <Button type="submit">{t('home.submit')}</Button>
        </form>
      </section>
      <section aria-labelledby="browse">
        <h2 id="browse" className="text-h3 font-semibold">
          {t('home.browse')}
        </h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {POPULAR.map(([state, city, label]) => (
            <li key={city}>
              <AppLink
                href={localePath(locale, routes.area(state, city))}
                className="inline-flex min-h-11 items-center rounded-full border border-border-strong bg-surface px-4 hover:bg-surface-muted"
              >
                {label}
              </AppLink>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
