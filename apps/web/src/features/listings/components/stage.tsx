import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface Props {
  /** Ảnh phủ kín tấm, tự đặt `absolute inset-0` và nền tối của nó. Không có thì tấm là nền thương hiệu. */
  photo?: ReactNode;
  /** Chữ nằm trên ảnh. */
  children: ReactNode;
  /** Nội dung thanh trắng đè lên mép dưới của ảnh. */
  bar?: ReactNode;
  /** Khách đang ngắm ảnh: lớp phủ nhẹ đi. Chữ nào cần lui thì dùng `group-data-clear/stage:`. */
  isClear?: boolean;
  /** Chiều cao tối thiểu của ảnh. */
  className?: string;
}

/**
 * Cỡ ảnh phủ tấm. Khung dọc của điện thoại cắt ảnh ngang nên phải tải theo chiều cao, nếu không sẽ mờ; nhưng ảnh
 * nằm dưới lớp phủ tối, không cần đủ từng điểm ảnh. Next chỉ báo tải sớm (`priority`), nên ảnh này phải kèm
 * `fetchPriority="high"`, không thì nó đợi sau JavaScript.
 */
export const STAGE_SIZES = '(min-width: 1024px) 100vw, 33rem';

const SHADE = 'absolute inset-0 -z-1 rounded-2xl bg-linear-to-b transition-opacity duration-500';

/**
 * Đầu trang mở bằng ảnh, cùng kiểu với trang chủ: ảnh bo góc cách mép màn hình 8px, header trong suốt nằm trên
 * ảnh, chữ ở giữa phía trên, một thanh trắng đè mép dưới.
 */
export function Stage({ photo, children, bar, isClear = false, className }: Props) {
  return (
    <div className="p-2 pb-0">
      <div
        data-clear={isClear || undefined}
        className={cn(
          'group/stage relative isolate flex flex-col rounded-2xl text-on-scrim [--focus:var(--highlight)]',
          !photo && 'bg-brand',
          className,
        )}
      >
        {photo}
        {/* Lớp chữ phủ cả tấm nhưng để chuột và ngón tay đi qua, tới ảnh bên dưới. */}
        <div className="stage-words pointer-events-none relative isolate flex flex-1 flex-col pt-17 pb-24 lg:pt-19 [&_:is(a,button)]:pointer-events-auto">
          <div
            aria-hidden
            className={cn(
              SHADE,
              'from-scrim/80 via-scrim/55 via-45% to-scrim/5 to-85% group-data-clear/stage:opacity-0',
            )}
          />
          {/* Ảnh để trống chữ vẫn cần nền cho header và hàng nút trên cùng. */}
          <div
            aria-hidden
            className={cn(
              SHADE,
              'from-scrim/85 via-scrim/70 via-18% to-scrim/0 to-42% opacity-0 group-data-clear/stage:opacity-100',
            )}
          />
          {children}
        </div>
      </div>
      {bar ? (
        <div className="stage-bar relative z-1 mx-3 -mt-16 rounded-2xl bg-surface p-5 shadow-md sm:mx-auto sm:w-fit sm:px-8 lg:-mt-10 lg:rounded-full lg:py-2.5 lg:ps-9 lg:pe-2.5">
          {bar}
        </div>
      ) : null}
    </div>
  );
}

/** Một số liệu trên thanh trắng. */
export function StageFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="text-small text-text-muted">{label}</dt>
      <dd className="text-h2 font-bold tracking-tight">{children}</dd>
    </div>
  );
}
