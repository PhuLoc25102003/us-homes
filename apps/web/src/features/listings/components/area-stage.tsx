'use client';

import type { ListingArea } from '@homes/shared';
import Image from 'next/image';
import { useState, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import { nameSize, photoFrame, type AreaPhoto } from '../area-photos';
import { AreaPhotoTransition } from './area-photo-transition';

/** Ảnh được phóng thêm một chút ở màn rộng; ở điện thoại thì tải theo chiều cao khung. */
const SIZES = '(min-width: 1024px) 115vw, 40rem';

interface Props {
  areas: (Pick<ListingArea, 'state' | 'city'> & { path: string; photo: AreaPhoto | null })[];
  /** Nơi đang xem. `null` (tìm không ra nơi nào) thì giữ nơi vừa xem. */
  active: string | null;
  /** Vị trí và kích thước. `--aside` là bề ngang bị danh sách che ở cuối dòng. */
  className?: string;
}

/**
 * Ảnh lớn của nơi đang được chỉ tới trong danh sách, tên rất lớn đứng sau các toà nhà như ở trang chủ. Đổi nơi
 * thì ảnh mới mở ra từ sau tấm danh sách, đợi tải xong mới mở nên không có lúc nào trống. Tên lặp lại danh sách nên
 * ẩn với trình đọc màn hình. Chỉ tải ảnh của nơi đã xem, vì có thể có vài trăm nơi.
 */
export function AreaStage({ areas, active, className }: Props) {
  // Theo thứ tự xem, nơi đang hiện ở cuối. Nơi ngay trước đó nằm dưới để nơi mới che lên.
  const [seen, setSeen] = useState(active ? [active] : []);
  const [loaded, setLoaded] = useState(seen);
  const isReady =
    loaded.includes(active ?? '') || !areas.find(({ path }) => path === active)?.photo;
  if (active && isReady && active !== seen.at(-1)) {
    setSeen([...seen.filter((path) => path !== active), active]);
  }
  const current = seen.at(-1);
  const previous = seen.at(-2);

  return (
    <div
      aria-hidden
      data-area-stage
      // Ảnh mở ra từ phần bên phải, chỗ tấm danh sách: ô cuối trong 2,2 ô (`area-opens`).
      style={{ '--count': 2.2, '--index': 1.2 } as CSSProperties}
      className={cn(
        'relative [container-type:size] isolate overflow-hidden rounded-2xl bg-brand text-on-scrim [--aside:0px] [--focal:0.5] [--depth:0.7] [--zoom:1]',
        className,
      )}
    >
      {areas
        .filter(({ path }) => path === active || seen.includes(path))
        .map(({ state, city, path, photo }) => {
          const isCurrent = path === current;
          const onLoad = () => setLoaded((paths) => [...paths, path]);
          const placed = photo ? photoFrame(photo) : null;
          return (
            <AreaPhotoTransition key={path} area={{ state, city }} isShown={isCurrent}>
              <div
                data-area-photo={isCurrent ? path : undefined}
                className={cn(
                  'absolute inset-0 overflow-hidden rounded-2xl bg-brand',
                  isCurrent && 'z-3',
                  isCurrent && previous && 'area-opens',
                  path === previous && 'area-covered z-2',
                  !isCurrent && path !== previous && 'opacity-0',
                )}
              >
                {photo ? (
                  <div style={placed?.frame} className="absolute">
                    <Image
                      src={photo.src}
                      alt=""
                      fill
                      sizes={SIZES}
                      // Ảnh đầu tiên đứng ngay đầu trang nên tải trước mọi thứ khác.
                      priority={isCurrent && !previous}
                      fetchPriority={isCurrent && !previous ? 'high' : undefined}
                      loading={isCurrent && !previous ? undefined : 'eager'}
                      onLoad={onLoad}
                      onError={onLoad}
                      className="object-cover"
                    />
                  </div>
                ) : null}
                <div
                  className={cn(
                    'absolute inset-0 bg-linear-to-b to-transparent',
                    photo?.skyline
                      ? 'from-scrim/70 via-scrim/30 via-30% to-75%'
                      : 'from-scrim/75 via-scrim/50 via-50% to-90%',
                  )}
                />
                <span
                  style={{
                    fontSize: `calc((100cqw - var(--aside)) * ${(nameSize(city) * 1.04) / 100})`,
                    top: `calc(${placed?.line ?? '50cqh'} - 0.77em)`,
                  }}
                  className="absolute start-0 w-[calc(100cqw-var(--aside))] text-center font-(family-name:--font-newsreader) leading-none font-light tracking-tight whitespace-nowrap"
                >
                  <span className={cn('block', isCurrent && previous && 'area-name')}>{city}</span>
                </span>
                {photo?.skyline ? (
                  // Cùng tấm ảnh, đã bỏ phần trời: trình duyệt không phải tải thêm ảnh nào.
                  <div
                    style={{
                      ...placed?.frame,
                      maskImage: `url(${photo.skyline.mask})`,
                      maskSize: '100% 100%',
                    }}
                    className="absolute"
                  >
                    <Image src={photo.src} alt="" fill sizes={SIZES} className="object-cover" />
                  </div>
                ) : null}
              </div>
            </AreaPhotoTransition>
          );
        })}
    </div>
  );
}
