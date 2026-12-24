import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { cn, formatUsd } from '@/lib/utils';
import { HomePlaceField } from './place-search';

const MAX_PRICES = [500_000, 750_000, 1_000_000, 1_500_000, 2_000_000, 3_000_000];
const BEDS = [1, 2, 3, 4, 5];

/** Nhãn nhỏ nằm trong ô, phía trên chữ đã chọn: bấm chỗ nào của ô cũng được. */
const LABEL =
  'pointer-events-none absolute inset-x-5 top-2.5 z-1 truncate text-small font-semibold lg:inset-x-6';
const FIELD =
  'min-h-15 rounded-full border-0 bg-transparent -outline-offset-3! px-5 pt-7 pb-2 text-body leading-6 placeholder:text-text-muted lg:px-6';

function Segment({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    // Màn hẹp chỉ còn ô nơi chốn; giá và phòng ngủ chọn tiếp ở trang tìm nhà.
    <div className="relative min-w-0 flex-1 max-md:hidden">
      <span aria-hidden className="absolute inset-y-3 -start-px border-s border-border" />
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      {children}
    </div>
  );
}

/** Form HTML thường (GET) tới trang tìm kiếm: chạy cả khi chưa có JS. Tên ô khớp `searchParsers`. */
export function HomeSearch({ locale, t }: { locale: Locale; t: Translate }) {
  return (
    <form
      action={localePath(locale, routes.homes)}
      role="search"
      className="flex items-center gap-0.5 rounded-full bg-surface p-2 text-text shadow-md"
    >
      <div className="min-w-0 flex-1 md:flex-[1.7]">
        <HomePlaceField labelClassName={LABEL} inputClassName={FIELD} />
      </div>
      <Segment id="home-price" label={t('filters.maxPrice')}>
        <Select
          id="home-price"
          name="maxPrice"
          label={t('filters.maxPrice')}
          className={cn(FIELD, 'hover:bg-surface-muted')}
          options={[
            { value: '', label: t('filters.any') },
            ...MAX_PRICES.map((price) => ({ value: String(price), label: formatUsd(price) })),
          ]}
        />
      </Segment>
      <Segment id="home-beds" label={t('filters.beds')}>
        <Select
          id="home-beds"
          name="beds"
          label={t('filters.beds')}
          className={cn(FIELD, 'hover:bg-surface-muted')}
          options={[
            { value: '', label: t('filters.any') },
            ...BEDS.map((count) => ({ value: String(count), label: `${count}+` })),
          ]}
        />
      </Segment>
      <Button type="submit" className="min-h-15 shrink-0 px-5 font-semibold lg:px-7">
        <span className="md:hidden">{t('home.submitShort')}</span>
        <span className="max-md:hidden">{t('home.submit')}</span>
      </Button>
    </form>
  );
}
