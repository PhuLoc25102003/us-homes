'use client';

import { useState, useSyncExternalStore, ViewTransition, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

/** Thẻ khách vừa bấm. Mỗi thẻ là một object riêng, vì cùng một nhà có thể đứng ở nhiều chỗ trong trang. */
let opened: object | null = null;
const watchers = new Set<() => void>();

function watch(notify: () => void) {
  watchers.add(notify);
  return () => watchers.delete(notify);
}

/** Đặt `onNavigate` lên link của thẻ, và `isOpened` cho các phần nối sang trang nhà. */
export function useHomeLink() {
  const [card] = useState(() => ({}));
  const isOpened = useSyncExternalStore(
    watch,
    () => opened === card,
    () => false,
  );
  const onNavigate = () =>
    // Phải xong trước khi Next bắt đầu sang trang, để trình duyệt chụp đúng ảnh vừa bấm.
    flushSync(() => {
      opened = card;
      for (const notify of watchers) notify();
    });
  return { isOpened, onNavigate };
}

/**
 * Nối ảnh của cùng một nhà giữa hai trang: bấm thẻ thì ảnh lớn dần thành ảnh đầu trang nhà. Hai chỗ cùng
 * tên trong một trang thì trình duyệt bỏ cả chuyển cảnh, nên thẻ chỉ mang tên khi vừa được bấm (`isOn`).
 */
export function HomePhotoTransition({
  id,
  isOn = true,
  children,
}: {
  id: string;
  isOn?: boolean;
  children: ReactNode;
}) {
  return (
    <ViewTransition name={isOn ? `home-photo-${id}` : undefined} share="home-photo" default="none">
      {children}
    </ViewTransition>
  );
}
