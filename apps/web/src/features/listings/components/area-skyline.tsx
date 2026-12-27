'use client';

import type { ListingArea } from '@homes/shared';
import { ArrowRight } from 'lucide-react';
import Image from 'next/image';
import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { latinDisplay } from '@/lib/fonts';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatUsd } from '@/lib/utils';
import { photoPosition, type AreaPhoto } from '../area-photos';
import { AreaPhotoTransition } from './area-photo-transition';

const SIZES = '(min-width: 1024px) 100vw, (min-width: 640px) 50vw, 75vw';

/** Tên ngắn thì chữ lớn, tên dài thì nhỏ lại để luôn trọn trong ảnh. Phần trăm bề ngang của dải. */
const nameSize = (city: string) => Math.min(23, 172 / city.length);

/** Nơi xem lần cuối, để bấm Back từ trang thành phố thì ảnh thu về đúng chỗ. Chỉ đổi khi khách rê hay Tab. */
let last = 0;
const remember = (index: number) => {
  last = index;
};

interface Props {
  areas: (ListingArea & { photo: AreaPhoto | null })[];
}

/**
 * Màn rộng: mỗi lúc một thành phố, ảnh phủ cả dải và tên rất lớn mọc lên từ sau các toà nhà (`skyline` trong
 * `area-photos.ts`; ảnh chưa tách trời thì tên nằm trên ảnh). Thanh trắng đè mép dưới liệt kê các nơi, rê
 * chuột hay Tab tới nơi nào thì ảnh nơi đó mở ra từ ngay trên tên nó. Màn hẹp là lưới hai cột.
 */
export function AreaSkyline({ areas }: Props) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const [active, setActive] = useState(() => Math.min(last, areas.length - 1));
  const [previous, setPrevious] = useState<number | null>(null);
  // Ở màn rộng chỉ tải ảnh đang hiện; các ảnh kia đợi tới lúc khách đưa chuột vào.
  const [isAwake, setIsAwake] = useState(false);

  const show = (index: number) => {
    setIsAwake(true);
    if (index === active) return;
    remember(index);
    setPrevious(active);
    setActive(index);
  };

  return (
    <div
      style={{ '--count': areas.length } as CSSProperties}
      className="@container lg:relative lg:isolate lg:[--stage:calc((100cqw-1rem)/2.3)]"
    >
      <div
        aria-hidden
        className="absolute inset-x-(--gutter) top-[calc(var(--stage)-3.5rem)] bottom-0 z-4 rounded-2xl bg-surface shadow-md max-lg:hidden"
      />
      <ul
        onPointerEnter={() => setIsAwake(true)}
        className="grid grid-cols-2 gap-3 px-(--gutter) sm:gap-5 lg:grid-cols-[repeat(var(--count),minmax(0,1fr))] lg:gap-0 lg:pt-[calc(var(--stage)-3.5rem)]"
      >
        {areas.map(({ state, city, count, minPriceUsd, photo }, index) => {
          const isActive = index === active;
          const position = photo ? photoPosition(photo) : undefined;
          return (
            <li
              key={routes.area(state, city)}
              onPointerEnter={() => show(index)}
              onFocus={() => show(index)}
              style={{ '--index': index } as CSSProperties}
              className="group/cell min-w-0 max-lg:odd:last:col-span-2"
            >
              <AppLink
                href={toPath(routes.area(state, city))}
                className="group/area relative block h-[clamp(13rem,27vw,25rem)] outline-none lg:static lg:h-full"
              >
                <AreaPhotoTransition area={{ state, city }}>
                  <span
                    aria-hidden
                    data-area-photo={routes.area(state, city)}
                    className={cn(
                      'absolute inset-0 overflow-hidden rounded-xl bg-brand text-on-scrim lg:inset-x-2 lg:bottom-auto lg:h-(--stage) lg:rounded-2xl',
                      isActive && 'lg:z-3',
                      isActive && previous !== null && 'lg:area-opens',
                      index === previous && 'lg:z-2',
                      !isActive && index !== previous && 'lg:invisible',
                      !isActive && !isAwake && 'lg:hidden',
                    )}
                  >
                    {photo ? (
                      <Image
                        src={photo.src}
                        alt=""
                        fill
                        sizes={SIZES}
                        style={position}
                        className="object-cover"
                      />
                    ) : null}
                    <span className="absolute inset-0 bg-linear-to-b from-scrim/45 to-transparent to-65% max-lg:hidden" />
                    <span
                      style={{
                        top: `calc(${photo?.skyline?.line ?? 60}% - 0.77em)`,
                        fontSize: `${nameSize(city)}cqw`,
                      }}
                      className={cn(
                        latinDisplay,
                        'area-rises absolute inset-x-0 text-center font-(family-name:--font-newsreader) leading-none font-light tracking-tight whitespace-nowrap max-lg:hidden',
                      )}
                    >
                      <span className={cn('block', isActive && previous !== null && 'area-name')}>
                        {city}
                      </span>
                    </span>
                    {photo?.skyline ? (
                      // Cùng tấm ảnh, đã bỏ phần trời: trình duyệt không phải tải thêm ảnh nào.
                      <Image
                        src={photo.src}
                        alt=""
                        fill
                        sizes={SIZES}
                        style={{
                          ...position,
                          maskImage: `url(${photo.skyline.mask})`,
                          maskPosition: position?.objectPosition,
                          maskSize: 'cover',
                        }}
                        className="object-cover max-lg:hidden"
                      />
                    ) : null}
                    <span className="absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-scrim/85 via-scrim/50 to-transparent lg:hidden" />
                  </span>
                </AreaPhotoTransition>
                <span
                  className={cn(
                    'relative z-10 flex h-full flex-col justify-end rounded-xl p-4 -outline-offset-6 outline-highlight group-focus-visible/area:outline-3 max-lg:text-on-scrim sm:p-5',
                    'lg:justify-start lg:rounded-2xl lg:px-7 lg:py-6 lg:text-text-muted lg:outline-focus',
                  )}
                >
                  <span
                    className={cn(
                      'flex items-center justify-between gap-3 font-display text-h1 font-light transition-colors duration-300 lg:text-h2 xl:text-h1',
                      isActive && 'lg:text-text',
                    )}
                  >
                    <span className="min-w-0 text-balance break-words">{city}</span>
                    <ArrowRight
                      aria-hidden
                      className={cn(
                        'size-6 shrink-0 text-primary transition-[opacity,translate] duration-300 max-lg:hidden rtl:-scale-x-100',
                        !isActive && '-translate-x-2 opacity-0 rtl:translate-x-2',
                      )}
                    />
                  </span>
                  <span className="lg:mt-1">
                    {t('home.areaHomes', { count, price: formatUsd(minPriceUsd) })}
                  </span>
                </span>
              </AppLink>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
