'use client';

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { whenNear } from '@/lib/when-near';

/** Tải trước khoảng một màn hình, để lướt bình thường thì không thấy lúc chờ. */
const NEAR = '800px';
/** Sau chừng này lượt tự tải thì đợi khách bấm: chân trang có link pháp lý, phải luôn lướt tới được. */
const AUTO_STEPS = 3;

/**
 * Cuối một danh sách dài: lướt gần tới thì tự tải tiếp. Vẫn là một nút, dùng khi đã tự tải vài lượt và
 * khi lượt vừa rồi bị lỗi, để không gọi lại máy chủ liên tục.
 */
export function LoadMore({
  isLoading,
  isError = false,
  onLoad,
  onPress = onLoad,
  children,
}: {
  isLoading: boolean;
  isError?: boolean;
  onLoad: () => void;
  /** Khi bấm phải làm thêm việc, như đưa bàn phím tới dòng mới. */
  onPress?: () => void;
  children: ReactNode;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [steps, setSteps] = useState(AUTO_STEPS);
  const load = useEffectEvent(() => {
    setSteps(steps - 1);
    onLoad();
  });
  const isWaiting = !isLoading && !isError && steps > 0;
  // Chạy lại sau mỗi lượt để đo lại chỗ đứng của nút: danh sách ngắn thì nút vẫn còn ở gần.
  useEffect(() => {
    if (!isWaiting || !button.current) return;
    return whenNear(button.current, NEAR, load);
  }, [isWaiting, steps]);

  return (
    <Button
      ref={button}
      variant="secondary"
      loading={isLoading}
      onClick={() => {
        setSteps(AUTO_STEPS);
        onPress();
      }}
      className="self-center"
    >
      {children}
    </Button>
  );
}
