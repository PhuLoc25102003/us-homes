import Image from 'next/image';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const SIZES = '(min-width: 1024px) 70vw, 100vw';
const PHOTO = 'absolute bottom-0 aspect-[1140/1230]';
const FADE = 'transition-opacity duration-700 ease-in-out will-change-[opacity]';

interface Props {
  /** Đổi giữa hoàng hôn ở Seattle và ban ngày ở Austin. Không truyền thì chỉ có hoàng hôn. */
  isNoon?: boolean;
  children: ReactNode;
}

/**
 * Cảnh thành phố với bầu trời kéo dài lên để đặt chữ. Màu trời lấy đúng từ mép ảnh nên không thấy chỗ
 * nối. Chỉ để trang trí. Ảnh mẫu, nguồn: docs/design/assets/CREDITS.md.
 */
export function AuthPanel({ isNoon, children }: Props) {
  return (
    <div
      className={cn(
        'relative isolate h-48 overflow-hidden px-4 pt-5 transition-colors delay-300 duration-0 lg:sticky lg:top-19 lg:h-[calc(100dvh-4.75rem)] lg:pt-12 lg:pr-8 lg:pl-[max(clamp(1rem,4.45vw,4rem),calc(50vw-41rem))]',
        isNoon ? 'text-brand-fg' : 'text-brand',
      )}
    >
      <div aria-hidden className="absolute inset-0 -z-10 bg-sky-dusk dark:brightness-85">
        <div className={cn(PHOTO, 'inset-x-0 translate-y-[54%] lg:translate-y-[42%]')}>
          <Image
            src="/images/areas/seattle.jpg"
            alt=""
            fill
            priority
            sizes={SIZES}
            className="object-cover"
          />
          <div className="absolute inset-x-0 top-0 h-1/6 bg-linear-to-b from-sky-dusk" />
        </div>
        {isNoon === undefined ? null : (
          <div className={cn('absolute inset-0 bg-sky-noon', FADE, !isNoon && 'opacity-0')}>
            {/* Đẩy sang trái để toà nhà cao ở mép ảnh không nằm sau chữ. */}
            <div className={cn(PHOTO, '-left-1/4 w-5/4 translate-y-[45%] lg:translate-y-[38%]')}>
              <Image
                src="/images/areas/austin.jpg"
                alt=""
                fill
                priority
                sizes={SIZES}
                className="object-cover"
              />
              <div className="absolute inset-x-0 top-0 h-1/6 bg-linear-to-b from-sky-noon" />
            </div>
          </div>
        )}
      </div>
      {children}
    </div>
  );
}
