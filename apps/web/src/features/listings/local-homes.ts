import { nearbyHomesSchema, savedSearchFiltersSchema, type NearbyHomesInput } from '@homes/shared';
import { useSyncExternalStore } from 'react';
import type { z } from 'zod';

/** Một giá trị chỉ nằm trên máy của khách, không cần tài khoản và không gửi đi đâu. `null` là chưa có. */
function localValue(storageKey: string) {
  const listeners = new Set<() => void>();

  const read = (): string | null => {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  };
  const write = (value: string | null) => {
    try {
      if (value === null) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, value);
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
  /** Trang nằm trong cache nên lần vẽ đầu luôn trống. */
  const useValue = () => useSyncExternalStore(subscribe, read, () => null);

  return { read, write, useValue };
}

/** Danh sách mã nhà. Mới nhất trước. */
function localList(storageKey: string, limit: number) {
  const stored = localValue(storageKey);
  const parse = (text: string | null) => (text ? text.split(',') : []);
  const write = (ids: string[]) =>
    stored.write(ids.length === 0 ? null : ids.slice(0, limit).join(','));

  return {
    /** Thêm lại thì lên đầu. Quá giới hạn thì bỏ mã cũ nhất. */
    add: (id: string) => write([id, ...parse(stored.read()).filter((other) => other !== id)]),
    clear: () => write([]),
    read: () => parse(stored.read()),
    useIds: () => parse(stored.useValue()),
  };
}

/** Nhà khách đã mở xem. */
export const seenHomes = localList('homes.seen', 50);

/** Vị trí đã làm tròn, hoặc thành phố hay ZIP khách gõ. */
export type NearbyArea = NearbyHomesInput['near'];

const storedArea = localValue('homes.nearby');
/** Nơi khách muốn xem nhà gần đó. */
export const nearbyArea = {
  /** Đi qua schema nên toạ độ luôn được làm tròn trước khi ghi. */
  choose: (area: NearbyArea) =>
    storedArea.write(JSON.stringify(nearbyHomesSchema.shape.near.parse(area))),
  forget: () => storedArea.write(null),
  useArea: () => parseWith(nearbyHomesSchema.shape.near, storedArea.useValue()),
};

/** Chữ hỏng hoặc của bản web cũ thì coi như chưa có. */
function parseWith<T>(schema: z.ZodType<T>, text: string | null): T | null {
  if (!text) return null;
  try {
    return schema.safeParse(JSON.parse(text)).data ?? null;
  } catch {
    return null;
  }
}

/** Phần của một lần tìm nói lên khách thích gì. Không giữ từ khoá vì khách có thể gõ chuyện riêng. */
const recentSearchSchema = savedSearchFiltersSchema.pick({
  state: true,
  city: true,
  zip: true,
  type: true,
  minPrice: true,
  maxPrice: true,
  beds: true,
});
type RecentSearch = z.infer<typeof recentSearchSchema>;

const MAX_SEARCHES = 5;
const storedSearches = localValue('homes.searched');
const placeKey = ({ city = '', state = '', zip = '' }: RecentSearch) =>
  [city.toLowerCase(), state, zip].join('/');
/** Những lần tìm gần đây, mới nhất trước. Mỗi nơi chỉ giữ lần cuối, vì khách hay chỉnh dần bộ lọc. */
export const recentSearches = {
  add: (filters: unknown) => {
    const search = recentSearchSchema.safeParse(filters).data;
    if (!search || Object.keys(search).length === 0) return;
    const others = recentSearches.read().filter((other) => placeKey(other) !== placeKey(search));
    storedSearches.write(JSON.stringify([search, ...others].slice(0, MAX_SEARCHES)));
  },
  read: () => parseWith(recentSearchSchema.array(), storedSearches.read()) ?? [],
  clear: () => storedSearches.write(null),
  useHasAny: () => storedSearches.useValue() !== null,
};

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
