import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { formatUsd } from '@/lib/utils';

const MAX_PRICES = [500_000, 750_000, 1_000_000, 1_500_000, 2_000_000, 3_000_000];
const BEDS = [1, 2, 3, 4, 5];

/** Ô nhập trên nền thương hiệu: chỉ có đường gạch dưới. */
const FIELD =
  'min-h-12 rounded-none border-0 border-b border-brand-border bg-brand px-0 text-h2 text-brand-fg placeholder:text-brand-muted';

function Label(props: ComponentProps<'label'>) {
  return <label className="text-small text-brand-muted" {...props} />;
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
        <Label htmlFor="home-city">{t('filters.place')}</Label>
        <Input
          id="home-city"
          name="city"
          placeholder={t('home.placeholder')}
          autoComplete="off"
          className={FIELD}
        />
      </div>
      <div>
        <Label htmlFor="home-price">{t('filters.maxPrice')}</Label>
        <NativeSelect id="home-price" name="maxPrice" className={FIELD}>
          <option value="">{t('filters.any')}</option>
          {MAX_PRICES.map((price) => (
            <option key={price} value={price}>
              {formatUsd(price)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div>
        <Label htmlFor="home-beds">{t('filters.beds')}</Label>
        <NativeSelect id="home-beds" name="beds" className={FIELD}>
          <option value="">{t('filters.any')}</option>
          {BEDS.map((count) => (
            <option key={count} value={count}>
              {count}+
            </option>
          ))}
        </NativeSelect>
      </div>
      <Button type="submit" variant="highlight" className="col-span-2 min-h-15 lg:col-span-1">
        {t('home.submit')}
      </Button>
    </form>
  );
}
