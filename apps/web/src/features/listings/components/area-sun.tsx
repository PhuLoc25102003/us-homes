'use client';

import Image from 'next/image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { AreaPhoto } from '../area-photos';

/** Tới chừng này nơi thì tải sẵn mọi ảnh; nhiều hơn chỉ tải ảnh của nơi đã xem, vì có thể có vài trăm. */
const PRELOAD = 6;

interface Props {
  areas: { path: string; city: string; photo: AreaPhoto | null }[];
  /** Nơi đang xem. `null` (tìm không ra nơi nào) thì giữ nơi vừa xem. */
  active: string | null;
  sizes: string;
  /** Kích thước và màu của mặt trời khi nơi đó chưa có ảnh. */
  className?: string;
}

/**
 * Mặt trời cho thấy một thành phố ban ngày. Đổi nơi thì mặt trời mới lướt ngang, che dần mặt trời cũ.
 */
export function AreaSun({ areas, active, sizes, className }: Props) {
  const { t } = useTranslation();
  // Theo thứ tự xem, nơi đang xem ở cuối. Nơi ngay trước đó nằm dưới để nơi mới che lên.
  const [seen, setSeen] = useState(active ? [active] : []);
  if (active && active !== seen.at(-1)) {
    setSeen([...seen.filter((path) => path !== active), active]);
  }
  const current = seen.at(-1);
  const previous = seen.at(-2);

  return (
    <div className={cn('relative aspect-square overflow-hidden rounded-full', className)}>
      {areas
        .filter(({ path }) => areas.length <= PRELOAD || seen.includes(path))
        .map(({ path, city, photo }) => (
          <div
            key={path}
            className={cn(
              'absolute inset-0 rounded-full bg-inherit',
              path === current && 'z-20',
              path === current && previous && 'animate-eclipse',
              path === previous && 'z-10',
              path !== current && path !== previous && 'opacity-0',
            )}
          >
            {photo ? (
              <Image
                src={photo.src}
                alt={path === current ? t('listing.photoAlt', { address: city }) : ''}
                fill
                sizes={sizes}
                className="object-cover"
              />
            ) : (
              // Chưa nhà nào ở đó có ảnh: để tên thay cho một mảng trống.
              <p
                aria-hidden
                className="absolute inset-0 grid place-items-center p-8 text-center font-display text-section font-light break-words"
              >
                {city}
              </p>
            )}
          </div>
        ))}
    </div>
  );
}
