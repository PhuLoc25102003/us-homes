/** `%` và `_` người dùng gõ là chữ thường, không phải ký tự đại diện. `_` rất hay có trong email. */
export const escapeLike = (text: string) => text.replace(/[\\%_]/g, '\\$&');

export const contains = (text: string) =>
  ({ contains: escapeLike(text), mode: 'insensitive' }) as const;

/** Từng từ người dùng gõ. Dấu phẩy trong địa chỉ cũng là chỗ ngắt. */
export const wordsOf = (text: string) => text.split(/[\s,]+/).filter(Boolean);

/** Số điện thoại lưu dạng `+14085550100`, người dùng gõ kiểu nào cũng tìm ra. Có chữ thì không phải số. */
export function phoneDigits(text: string): string | null {
  const digits = text.replace(/\D/g, '');
  return digits.length >= 3 && !/\p{L}/u.test(text) ? digits : null;
}
