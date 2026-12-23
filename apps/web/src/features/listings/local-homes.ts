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
  const remove = (id: string) => write(parse(read()).filter((other) => other !== id));

  return {
    /** Thêm lại thì lên đầu. Quá giới hạn thì bỏ mã cũ nhất. */
    add: (id: string) => write([id, ...parse(read()).filter((other) => other !== id)]),
    remove,
    clear: () => write([]),
    read: () => parse(read()),
    /** Trang nằm trong cache nên lần vẽ đầu luôn trống. */
    useIds: () => parse(useSyncExternalStore(subscribe, read, () => null)),
  };
}

/** Nhà khách đã mở xem. */
export const seenHomes = localList('homes.seen', 50);
/** Nhà khách không muốn thấy trong kết quả tìm. */
export const hiddenHomes = localList('homes.hidden', 500);
