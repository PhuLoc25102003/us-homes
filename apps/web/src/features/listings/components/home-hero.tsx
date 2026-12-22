import type { FeaturedHome } from '@homes/shared';
import Image from 'next/image';
import { AppLink } from '@/components/common/app-link';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { formatUsd } from '@/lib/utils';
import { HERO_SIZES } from '../hero-sizes';
import { DayNightPhoto } from './day-night-photo';

interface Props {
  featured: FeaturedHome | null;
  locale: Locale;
  t: Translate;
}

/**
 * Đầu trang chủ. Có cặp ảnh ngày và đêm: mặt trời kéo được. Chỉ có một ảnh: hiện ảnh đó. Chưa có
 * nhà hoặc API lỗi: chỉ còn tiêu đề trên nền thương hiệu.
 */
export function HomeHero({ featured, locale, t }: Props) {
  if (!featured) {
    return (
      <section data-full-bleed className="on-brand gutter pt-40 pb-16">
        <h1 className="rise-in max-w-5xl font-display text-hero font-light text-balance">
          {t('home.title')}
        </h1>
      </section>
    );
  }
  const { home, photos } = featured;
  const address = `${home.addressLine}, ${home.city}, ${home.state}`;
  return (
    <section
      data-full-bleed
      className="on-brand relative flex h-[calc(100svh-4rem)] max-h-[66rem] min-h-[42rem] flex-col justify-between overflow-hidden"
    >
      {photos ? (
        <DayNightPhoto {...photos} alt={t('listing.photoAlt', { address })} />
      ) : (
        <>
          {home.coverPhotoUrl ? (
            <Image
              src={home.coverPhotoUrl}
              alt={t('listing.photoAlt', { address })}
              fill
              priority
              sizes={HERO_SIZES}
              className="object-cover"
            />
          ) : null}
          <div className="absolute inset-0 bg-linear-to-b from-brand/80 via-brand/20 via-60% to-brand" />
        </>
      )}
      <h1 className="rise-in gutter pointer-events-none relative pt-24 font-display text-hero font-light text-balance lg:pt-28">
        {photos ? (
          <>
            {t('home.night')} <span className="text-highlight">{t('home.day')}</span>
          </>
        ) : (
          t('home.title')
        )}
      </h1>
      <div className="gutter pointer-events-none relative flex flex-col justify-between gap-x-8 gap-y-2 pb-6 lg:flex-row lg:items-baseline">
        <p className="hidden lg:block">{photos ? t('home.dragSun') : null}</p>
        <div className="flex flex-col gap-x-6 sm:flex-row sm:items-baseline">
          <p className="text-h1 font-medium tracking-tight">{formatUsd(home.priceUsd)}</p>
          <p>{address}</p>
          <AppLink
            href={localePath(locale, routes.listing(home))}
            className="pointer-events-auto inline-flex min-h-11 items-center self-start font-semibold underline underline-offset-6 sm:self-auto"
          >
            {t('home.viewHome')}
          </AppLink>
        </div>
      </div>
    </section>
  );
}
