'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef, useState, type ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Lệch dưới mức này là do làm tròn, không phải còn nội dung. */
const SLACK_PX = 4;
/** Mỗi lần bấm đi gần hết phần đang thấy, chừa lại một chút để không lạc. */
const STEP = 0.7;

const EDGE =
  'absolute inset-y-0 flex w-11 cursor-pointer items-center text-text transition-opacity duration-200';

/** Màn cảm ứng vuốt thẳng trên ảnh, không cần nút. */
const DISC =
  'absolute grid size-12 cursor-pointer place-items-center rounded-full bg-surface text-text shadow-md transition-opacity duration-200 hover:bg-surface-muted pointer-coarse:hidden';

interface Props extends ComponentProps<'div'> {
  /** Khung ngoài: nền, viền, bo góc. */
  frameClassName: string;
  /** Màu mờ dần ở hai đầu, trùng nền của khung, như `from-surface`. */
  edgeClassName?: string;
  /** Hàng ảnh: mũi tên là nút tròn nổi trên ảnh, nội dung chạy tới mép thay vì mờ dần. Truyền vị trí, như `top-26`. */
  discClassName?: string;
}

/**
 * Hàng nút dài hơn màn hình thì vuốt ngang. Đầu nào còn nội dung thì đầu đó có mũi tên, bấm được bằng
 * chuột hay ngón tay. Bàn phím và trình đọc màn hình đi thẳng tới từng nút nên không cần mũi tên.
 */
export function ScrollRow({
  frameClassName,
  edgeClassName,
  discClassName,
  className,
  children,
  ...props
}: Props) {
  const row = useRef<HTMLDivElement>(null);
  const [hasBefore, setHasBefore] = useState(false);
  const [hasAfter, setHasAfter] = useState(false);

  const watch = (node: HTMLDivElement | null) => {
    row.current = node;
    if (!node) return;
    const measure = () => {
      // Chữ viết từ phải sang trái thì `scrollLeft` là số âm.
      const passed = Math.abs(node.scrollLeft);
      setHasBefore(passed > SLACK_PX);
      setHasAfter(node.scrollWidth - node.clientWidth - passed > SLACK_PX);
    };
    // Mở trang mà nút đang chọn nằm khuất thì đưa nó vào giữa.
    const chosen = node.querySelector('[aria-pressed="true"], [aria-current="page"]');
    if (chosen) {
      const [outer, inner] = [node.getBoundingClientRect(), chosen.getBoundingClientRect()];
      if (inner.left < outer.left || inner.right > outer.right) {
        node.scrollLeft += inner.left + inner.width / 2 - outer.left - outer.width / 2;
      }
    }
    const sizes = new ResizeObserver(measure);
    sizes.observe(node);
    for (const child of node.children) sizes.observe(child);
    node.addEventListener('scroll', measure, { passive: true });
    return () => {
      sizes.disconnect();
      node.removeEventListener('scroll', measure);
    };
  };

  const move = (direction: 1 | -1) => {
    const node = row.current;
    if (!node) return;
    const sign = getComputedStyle(node).direction === 'rtl' ? -direction : direction;
    const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollBy({
      left: sign * node.clientWidth * STEP,
      behavior: isStill ? 'instant' : 'smooth',
    });
  };

  return (
    <div className={cn('relative max-w-full min-w-0 overflow-clip rounded-full', frameClassName)}>
      <div
        ref={watch}
        // `scroll-px` để nút vừa nhận focus không nằm dưới mũi tên. `relative` để chữ ẩn không làm trang tràn ngang.
        className={cn(
          'relative flex scroll-px-11 overflow-x-auto rounded-full p-1 [scrollbar-width:none]',
          className,
        )}
        {...props}
      >
        {children}
      </div>
      <button
        type="button"
        aria-hidden
        tabIndex={-1}
        onClick={() => move(-1)}
        className={cn(
          discClassName
            ? [DISC, 'start-4', discClassName]
            : [
                EDGE,
                'start-0 justify-start bg-linear-to-r from-60% ps-2 rtl:bg-linear-to-l',
                edgeClassName,
              ],
          !hasBefore && 'pointer-events-none opacity-0',
        )}
      >
        <ChevronLeft className="size-5" />
      </button>
      <button
        type="button"
        aria-hidden
        tabIndex={-1}
        onClick={() => move(1)}
        className={cn(
          discClassName
            ? [DISC, 'end-4', discClassName]
            : [
                EDGE,
                'end-0 justify-end bg-linear-to-l from-60% pe-2 rtl:bg-linear-to-r',
                edgeClassName,
              ],
          !hasAfter && 'pointer-events-none opacity-0',
        )}
      >
        <ChevronRight className="size-5" />
      </button>
    </div>
  );
}
