'use client';

import { MoveHorizontal } from 'lucide-react';
import Image from 'next/image';
import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { HERO_SIZES } from '../hero-sizes';
import { sunHeight } from '../sun-path';

interface Props {
  day: string;
  night: string;
  alt: string;
}

const MIN_X = 12;
const MAX_X = 88;
const clamp = (value: number) => Math.min(MAX_X, Math.max(MIN_X, value));

/**
 * Ảnh ban đêm phủ kín khung; mặt trời là ô tròn nhìn thấy ảnh ban ngày cùng góc. Thanh trượt ẩn
 * giữ vị trí nên dùng được bằng phím mũi tên và trình đọc màn hình.
 */
export function DayNightPhoto({ day, night, alt }: Props) {
  const { t } = useTranslation();
  const frame = useRef<HTMLDivElement>(null);
  const grabOffset = useRef(0);
  const [x, setX] = useState(35);

  const pointerX = (event: PointerEvent) => {
    const { left, width } = frame.current!.getBoundingClientRect();
    return ((event.clientX - left) / width) * 100;
  };

  return (
    <div
      ref={frame}
      style={{ '--sun-x': `${x}%`, '--sun-y': `${sunHeight(x)}%` } as CSSProperties}
      className="sunrise absolute inset-0 [--sun-r:clamp(7.5rem,min(18.75vw,27svh),21rem)]"
    >
      <Image src={night} alt={alt} fill priority sizes={HERO_SIZES} className="object-cover" />
      <div className="absolute inset-0 bg-linear-to-b from-brand/80 via-brand/20 via-60% to-brand" />
      <svg
        aria-hidden
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full fill-none stroke-highlight"
      >
        <path
          d="M0 85 Q50 31 100 85"
          strokeWidth="1.5"
          strokeDasharray="2 10"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <Image
        src={day}
        alt=""
        fill
        loading="eager"
        sizes={HERO_SIZES}
        className="object-cover [clip-path:circle(var(--sun-r)_at_var(--sun-x)_var(--sun-y))]"
      />
      <input
        type="range"
        // Vị trí tính từ mép trái ảnh, ở mọi ngôn ngữ.
        dir="ltr"
        min={MIN_X}
        max={MAX_X}
        value={x}
        onChange={(event) => setX(Number(event.target.value))}
        aria-label={t('home.sun')}
        className="peer sr-only"
      />
      <div
        data-testid="sun"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          grabOffset.current = pointerX(event) - x;
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            setX(clamp(pointerX(event) - grabOffset.current));
          }
        }}
        className="absolute top-(--sun-y) left-(--sun-x) size-[calc(var(--sun-r)*2+1.25rem)] -translate-1/2 cursor-grab touch-pan-y rounded-full border-[1.5px] border-highlight outline-offset-4 outline-highlight select-none peer-focus-visible:outline-3 active:cursor-grabbing"
      >
        <span className="absolute bottom-0 left-1/2 grid size-13 -translate-x-1/2 translate-y-1/2 place-items-center rounded-full bg-highlight text-highlight-fg">
          <MoveHorizontal aria-hidden className="size-5" />
        </span>
      </div>
    </div>
  );
}
