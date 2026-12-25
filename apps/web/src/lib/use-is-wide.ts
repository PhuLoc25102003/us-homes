import { useSyncExternalStore } from 'react';

/** Cùng ngưỡng với các cỡ cùng tên của Tailwind. */
const MIN_WIDTH = { lg: '64rem', xl: '80rem', '2xl': '96rem' };

function watch(minWidth: string) {
  const query = `(min-width: ${minWidth})`;
  return {
    subscribe: (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    read: () => window.matchMedia(query).matches,
  };
}

const SCREENS = {
  lg: watch(MIN_WIDTH.lg),
  xl: watch(MIN_WIDTH.xl),
  '2xl': watch(MIN_WIDTH['2xl']),
};

/**
 * Màn hình có rộng từ cỡ này trở lên hay không. Chỉ dùng khi phải quyết định bằng JavaScript, như có tải
 * bản đồ hay không, hoặc đếm số điều kiện; ẩn hiện thông thường thì dùng class `lg:`. Ở server luôn là `false`.
 */
export function useIsWide(from: keyof typeof SCREENS = 'lg'): boolean {
  const { subscribe, read } = SCREENS[from];
  return useSyncExternalStore(subscribe, read, () => false);
}
