import { useSyncExternalStore } from 'react';

/** Danh sách mã nhà chỉ nằm trên máy của khách, không cần tài khoản và không gửi đi đâu. Mới nhất trước. */
function localList(storageKey: string, limit: number) {
  const listeners = new Set<() => void>();

  const read = (): string | null => {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  };
  const parse = (stored: string | null) => (stored ? stored.split(',') : []);
  const write = (ids: string[]) => {
    try {
      if (ids.length === 0) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, ids.slice(0, limit).join(','));
    } catch {
      /* Trình duyệt chặn lưu trữ: coi như không nhớ. */
    }
    listeners.forEach((notify) => notify());
  };
  const subscribe = (onChange: () => void) => {
    listeners.add(onChange);
    window.addEventListener('storage', onChange);
    return () => {
      listeners.delete(onChange);
      window.removeEventListener('storage', onChange);
    };
  };

  return {
    /** Thêm lại thì lên đầu. Quá giới hạn thì bỏ mã cũ nhất. */
    add: (id: string) => write([id, ...parse(read()).filter((other) => other !== id)]),
    clear: () => write([]),
    read: () => parse(read()),
    /** Trang nằm trong cache nên lần vẽ đầu luôn trống. */
    useIds: () => parse(useSyncExternalStore(subscribe, read, () => null)),
  };
}

/** Nhà khách đã mở xem. */
export const seenHomes = localList('homes.seen', 50);

const COUNTED_KEY = 'homes.counted';
/** Nhà đã tính lượt xem trong phiên này của trình duyệt. */
export const countedHomes = {
  /** `false` khi đã có rồi, hoặc trình duyệt chặn lưu trữ: thà thiếu còn hơn đếm lặp. */
  add(id: string): boolean {
    try {
      const ids = sessionStorage.getItem(COUNTED_KEY)?.split(',') ?? [];
      if (ids.includes(id)) return false;
      sessionStorage.setItem(COUNTED_KEY, [...ids, id].join(','));
      return true;
    } catch {
      return false;
    }
  },
};
