import Image from 'next/image';

const SIZES = '(min-width: 1280px) 56vw, (min-width: 1024px) 50vw, 100vw';

/**
 * Cặp ảnh ngày và đêm chụp cùng một chỗ. Theo `--dusk` (0 là ngày, 1 là đêm) mặt trời đi hết cung
 * rồi khuất, nhà lên đèn. Chỉ để trang trí. Ảnh mẫu, thay bằng ảnh của khách trước production.
 */
export function HouseLights() {
  return (
    <div
      aria-hidden
      className="relative h-40 shrink-0 overflow-hidden bg-brand sm:h-64 lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-1/2 xl:w-[56%]"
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
          className="object-cover opacity-(--dusk) transition-opacity duration-[1.6s] ease-in-out"
        />
      </div>
      {/* Tay quay có tâm ở giữa mép dưới, mặt trời nằm ở đầu tay quay. */}
      <div className="absolute bottom-0 left-1/2 h-[80%] rotate-[calc(-28deg+var(--dusk)*118deg)] transition-[rotate] duration-[1.6s] ease-in-out starting:-rotate-90 origin-bottom">
        <div className="size-14 -translate-1/2 rounded-full bg-highlight ring-12 ring-highlight/25 lg:size-24 lg:ring-20" />
      </div>
    </div>
  );
}
