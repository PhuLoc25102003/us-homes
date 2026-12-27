'use client';

import type { ListingArea } from '@homes/shared';
import Image from 'next/image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn, formatUsd } from '@/lib/utils';
import { photoPosition, type AreaPhoto } from '../area-photos';

/** Tới chừng này nơi thì tải sẵn mọi ảnh; nhiều hơn chỉ tải ảnh của nơi đã xem, vì có thể có vài trăm. */
const PRELOAD = 6;

interface Props {
  areas: (Pick<ListingArea, 'city' | 'count' | 'minPriceUsd'> & {
    path: string;
    photo: AreaPhoto | null;
  })[];
  /** Nơi đang xem. `null` (tìm không ra nơi nào) thì giữ nơi vừa xem. */
  active: string | null;
  sizes: string;
  /** Vị trí và kích thước. */
  className?: string;
}

/**
 * Ảnh lớn của nơi đang được chỉ tới trong danh sách bên cạnh, có tên ngay trên ảnh. Đổi nơi thì ảnh mới
 * hiện dần lên ảnh cũ. Chữ lặp lại danh sách nên ẩn với trình đọc màn hình.
 */
export function AreaStage({ areas, active, sizes, className }: Props) {
  const { t } = useTranslation();
  // Theo thứ tự xem, nơi đang xem ở cuối. Nơi ngay trước đó nằm dưới để nơi mới che lên.
  const [seen, setSeen] = useState(active ? [active] : []);
  if (active && active !== seen.at(-1)) {
    setSeen([...seen.filter((path) => path !== active), active]);
  }
  const current = seen.at(-1);
  const previous = seen.at(-2);

  return (
    <div
      aria-hidden
      data-area-stage
      className={cn('relative overflow-hidden rounded-2xl bg-brand text-on-scrim', className)}
    >
      {areas
        .filter(({ path }) => areas.length <= PRELOAD || seen.includes(path))
        .map(({ path, city, count, minPriceUsd, photo }) => (
          <div
            key={path}
            className={cn(
              'absolute inset-0 flex flex-col justify-end bg-inherit p-8 xl:p-10',
              path === current && 'z-20',
              path === current && previous && 'modal-fade',
              path === previous && 'z-10',
              path !== current && path !== previous && 'opacity-0',
            )}
          >
            {photo ? (
              <Image
                src={photo.src}
                alt=""
                fill
                sizes={sizes}
                // Ảnh đầu tiên đứng ngay đầu trang nên tải trước mọi thứ khác.
                priority={path === current && !previous}
                style={photoPosition(photo)}
                className="object-cover"
              />
            ) : null}
            <span className="absolute inset-x-0 bottom-0 h-2/5 min-h-72 bg-linear-to-t from-scrim/85 via-scrim/50 to-transparent" />
            <span className="relative font-display text-section font-light text-balance break-words">
              {city}
            </span>
            <span className="relative mt-3 text-h3">
              {t('home.areaHomes', { count, price: formatUsd(minPriceUsd) })}
            </span>
          </div>
        ))}
    </div>
  );
}
