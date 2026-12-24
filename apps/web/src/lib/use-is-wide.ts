import { useSyncExternalStore } from 'react';

/** Cùng ngưỡng với `lg` của Tailwind. */
const WIDE = '(min-width: 64rem)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/**
 * Màn hình có đủ chỗ cho hai cột hay không. Chỉ dùng để quyết định có tải thứ nặng như bản đồ; ẩn hiện
 * thông thường thì dùng class `lg:`. Ở server luôn là `false`.
 */
export function useIsWide(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}
