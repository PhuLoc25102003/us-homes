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
  /** Khung đứng ngay đầu trang: ảnh đầu tiên tải ngay. */
  isFirstOnPage?: boolean;
  /** Kích thước, và màu khi nơi đó chưa có ảnh. */
  className?: string;
}

/**
 * Ảnh lớn của nơi đang được chỉ tới trong danh sách bên cạnh. Đổi nơi thì ảnh mới hiện dần lên ảnh cũ.
 */
export function AreaStage({ areas, active, sizes, isFirstOnPage = false, className }: Props) {
  const { t } = useTranslation();
  // Theo thứ tự xem, nơi đang xem ở cuối. Nơi ngay trước đó nằm dưới để nơi mới che lên.
  const [seen, setSeen] = useState(active ? [active] : []);
  if (active && active !== seen.at(-1)) {
    setSeen([...seen.filter((path) => path !== active), active]);
  }
  const current = seen.at(-1);
  const previous = seen.at(-2);

  return (
    <div className={cn('relative overflow-hidden rounded-2xl', className)}>
      {areas
        .filter(({ path }) => areas.length <= PRELOAD || seen.includes(path))
        .map(({ path, city, photo }) => (
          <div
            key={path}
            className={cn(
              'absolute inset-0 rounded-2xl bg-inherit',
              path === current && 'z-20',
              path === current && previous && 'modal-fade',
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
                priority={isFirstOnPage && path === current && !previous}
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
