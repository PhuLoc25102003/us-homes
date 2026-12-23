import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'down-payment';
const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener('storage', onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onChange);
  };
}

function read(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Tiền trả trước khách đã nhập, chỉ nằm trên máy của khách. `null` là quên đi. */
export function rememberDownPayment(downUsd: number | null) {
  try {
    if (downUsd === null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, String(downUsd));
  } catch {
    /* Trình duyệt chặn lưu trữ: lần sau nhập lại. */
  }
  listeners.forEach((notify) => notify());
}

/**
 * Nhập ở bộ lọc tìm nhà thì trang nhà dùng luôn, để hai nơi ra cùng một số. Trang nhà là trang tĩnh
 * nên lần vẽ đầu chưa có số này.
 */
export function useDownPayment(): number | null {
  const stored = useSyncExternalStore(subscribe, read, () => null);
  return stored !== null && /^\d{1,10}$/.test(stored) ? Number(stored) : null;
}
