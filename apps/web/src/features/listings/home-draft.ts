import type { CreateListingFields } from '@homes/shared';

type Draft = Partial<CreateListingFields>;

/** Riêng từng tài khoản, vì hai người có thể dùng chung một máy. */
const keyOf = (userId: string) => `homes.draft.${userId}`;

/** Trình duyệt chặn lưu trữ (chế độ riêng tư, hết chỗ) thì coi như không có nháp. */
export function readHomeDraft(userId: string): Draft | null {
  try {
    const draft: unknown = JSON.parse(localStorage.getItem(keyOf(userId)) ?? 'null');
    if (typeof draft !== 'object' || draft === null) return null;
    // Ô số gõ sai là `NaN`, lưu thành `null`.
    return Object.fromEntries(Object.entries(draft).filter(([, value]) => value !== null));
  } catch {
    return null;
  }
}

export function writeHomeDraft(userId: string, draft: Draft): void {
  try {
    localStorage.setItem(keyOf(userId), JSON.stringify(draft));
  } catch {
    // Không lưu được thì thôi, form vẫn dùng bình thường.
  }
}

export function clearHomeDraft(userId: string): void {
  try {
    localStorage.removeItem(keyOf(userId));
  } catch {
    // Như trên.
  }
}
