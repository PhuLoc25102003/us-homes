import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { formatUsd } from '@/lib/utils';
import { HomePlaceField } from './place-search';

const MAX_PRICES = [500_000, 750_000, 1_000_000, 1_500_000, 2_000_000, 3_000_000];
const BEDS = [1, 2, 3, 4, 5];

/** Ô nhập trên nền thương hiệu: chỉ có đường gạch dưới, sáng lên khi đang nhập. */
const FIELD =
  'min-h-14 rounded-none border-0 border-b-2 border-brand-border outline-none! focus-visible:border-highlight data-[state=open]:border-highlight bg-brand px-0 text-h2 text-brand-fg placeholder:text-brand-muted';

const LABEL = 'block text-small text-brand-muted';

function Label(props: ComponentProps<'label'>) {
  return <label className={LABEL} {...props} />;
}

/** Form HTML thường (GET) tới trang tìm kiếm: chạy cả khi chưa có JS. Tên ô khớp `searchParsers`. */
export function HomeSearch({ locale, t }: { locale: Locale; t: Translate }) {
  return (
    <form
      action={localePath(locale, routes.homes)}
      role="search"
      className="on-brand gutter grid grid-cols-2 items-end gap-x-8 gap-y-6 pt-6 pb-10 lg:grid-cols-[2fr_1fr_1fr_1.35fr]"
    >
      <div className="col-span-2 lg:col-span-1">
        <HomePlaceField labelClassName={LABEL} inputClassName={FIELD} />
      </div>
      <div>
        <Label htmlFor="home-price">{t('filters.maxPrice')}</Label>
        <Select
          id="home-price"
          name="maxPrice"
          label={t('filters.maxPrice')}
          className={FIELD}
          options={[
            { value: '', label: t('filters.any') },
            ...MAX_PRICES.map((price) => ({ value: String(price), label: formatUsd(price) })),
          ]}
        />
      </div>
      <div>
        <Label htmlFor="home-beds">{t('filters.beds')}</Label>
        <Select
          id="home-beds"
          name="beds"
          label={t('filters.beds')}
          className={FIELD}
          options={[
            { value: '', label: t('filters.any') },
            ...BEDS.map((count) => ({ value: String(count), label: `${count}+` })),
          ]}
        />
      </div>
      <Button type="submit" variant="highlight" className="col-span-2 min-h-15 lg:col-span-1">
        {t('home.submit')}
      </Button>
    </form>
  );
}
