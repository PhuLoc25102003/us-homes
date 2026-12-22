import Image from 'next/image';
import { cn } from '@/lib/utils';

const SIZES = '(min-width: 1440px) 50rem, (min-width: 1024px) 55vw, 100vw';
const LAYER = 'object-cover transition-[opacity,filter] duration-[1.8s] ease-in-out';

/**
 * Cặp ảnh ngày và đêm chụp cùng một chỗ, ánh sáng đổi ngay trong ảnh theo `--dusk` (0 là ngày, 1 là
 * đêm). Mở trang thì trời sáng dần. Giao diện tối giữ ảnh đêm, điền form thì đèn trong nhà sáng
 * lên. Chỉ để trang trí. Ảnh mẫu, thay bằng ảnh của khách trước production.
 */
export function HouseLights() {
  return (
    <div
      aria-hidden
      className="relative h-40 shrink-0 overflow-hidden rounded-lg bg-brand sm:h-64 lg:h-auto lg:self-stretch"
    >
      {/* Phóng nhẹ để giấu viền tối ở đáy ảnh mẫu ban ngày. */}
      <div className="absolute inset-0 origin-top scale-[1.04]">
        <Image
          src="/images/demo/house-day.jpg"
          alt=""
          fill
          priority
          sizes={SIZES}
          className="object-cover"
        />
        <Image
          src="/images/demo/house-night.jpg"
          alt=""
          fill
          priority
          sizes={SIZES}
          className={cn(
            LAYER,
            'opacity-(--dusk) dark:opacity-100 dark:brightness-[calc(0.85+var(--dusk)*0.25)] starting:opacity-100',
          )}
        />
      </div>
    </div>
  );
}
