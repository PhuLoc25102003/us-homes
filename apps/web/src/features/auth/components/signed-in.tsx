'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import { useMe } from '@/lib/use-me';

const subscribe = () => () => {};

/** Chỉ hiện với người đã đăng nhập. Trang công khai nằm trong cache nên server luôn bỏ trống. */
export function SignedIn({ children }: { children: ReactNode }) {
  const isHydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const { data: user } = useMe();
  return isHydrated && user ? children : null;
}
