import type { ReactNode } from 'react';
import { AppLink } from '@/components/common/app-link';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import type { OpeningHome } from '../opening';
import { HomeOpening } from './home-opening';

/** Ảnh mẫu, thay bằng ảnh thật của khách trước khi lên production. */
const PHOTO =
  'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=2400&q=75';

interface Props {
  /** Nhà treo trong các khung nhỏ, có thể rỗng. */
  homes: OpeningHome[];
  locale: Locale;
  t: Translate;
  /** Thanh tìm nhà. */
  children: ReactNode;
}

/** Đầu trang chủ: ảnh lớn bo góc với các khung nhà đang bán, thanh tìm nhà đè mép dưới, lối cho chủ nhà. */
export function HomeHero({ homes, locale, t, children }: Props) {
  return (
    <section data-full-bleed="inset" className="p-2 pb-0">
      {/* Màn hình thấp: ảnh thấp lại để thanh tìm nhà và lối cho chủ nhà vẫn ở màn hình đầu tiên. */}
      <div className="relative h-[38rem] lg:h-[clamp(36rem,min(56vw,100svh-6.5rem),50rem)]">
        <HomeOpening homes={homes} photoUrl={PHOTO} />
        <div className="absolute inset-x-2 bottom-0 mx-auto max-w-4xl translate-y-1/2 sm:inset-x-5">
          {children}
        </div>
      </div>
      <p className="pt-11 text-center">
        <AppLink
          href={localePath(locale, routes.sell)}
          className="inline-flex min-h-11 items-center px-4 font-medium underline underline-offset-6"
        >
          {t('footer.sellYours')}
        </AppLink>
      </p>
    </section>
  );
}
