import Image from 'next/image';
import type { ReactNode } from 'react';
import type { Translate } from '@/lib/i18n/server';

/** Ảnh mẫu, thay bằng ảnh thật của khách trước khi lên production. */
const PHOTO =
  'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=2400&q=75';

/** Đầu trang chủ: ảnh phòng khách bo góc, tiêu đề trên mảng tường trống, thanh tìm nhà đè mép dưới. */
export function HomeHero({ t, children }: { t: Translate; children: ReactNode }) {
  return (
    <section data-full-bleed="inset" className="p-2 pb-0">
      <div className="relative h-[clamp(38rem,56vw,50rem)]">
        <div className="absolute inset-0 overflow-hidden rounded-2xl bg-brand">
          <Image
            src={PHOTO}
            alt=""
            fill
            priority
            // Ảnh ngang phủ khung cao: màn dọc phải tải theo chiều cao, nếu không sẽ mờ.
            sizes="(min-width: 1024px) 100vw, 60rem"
            className="object-cover object-[50%_45%]"
          />
          <div className="absolute inset-0 bg-linear-to-b from-scrim/65 via-scrim/20 via-60% to-scrim/10" />
        </div>
        <h1 className="rise-in relative px-5 pt-26 text-center font-display text-hero font-light text-balance text-on-scrim lg:pt-30">
          {t('home.title')}
        </h1>
        <div className="absolute inset-x-2 bottom-0 mx-auto max-w-4xl translate-y-1/2 sm:inset-x-5">
          {children}
        </div>
      </div>
    </section>
  );
}
