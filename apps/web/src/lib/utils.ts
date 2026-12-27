import { isoDay } from '@homes/shared';
import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Khai báo token cỡ chữ riêng để `text-small` không bị hiểu nhầm là màu chữ.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['hero', 'section', 'city', 'price', 'work', 'h1', 'h2', 'h3', 'body', 'small', 'tiny'],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const integer = new Intl.NumberFormat('en-US');

/** Giá theo chuẩn Mỹ: `$899,000`. */
export const formatUsd = (value: number) => usd.format(value);
const compactUsd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 2,
});
/** Giá rút gọn cho chỗ hẹp: `$750K`, `$1.5M`. */
export const formatUsdShort = (value: number) => compactUsd.format(value);
/** `+14085550100` thành `(408) 555-0100`. Dạng khác thì giữ nguyên. */
export const formatUsPhone = (value: string) =>
  value.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '($1) $2-$3');
/** Số có dấu phân cách hàng nghìn, ví dụ diện tích `1,500`. */
export const formatNumber = (value: number) => integer.format(value);

/** Ngày theo lịch của khách: buổi tối ở Mỹ thì UTC đã sang ngày hôm sau. */
export const localDay = (offset: number) => {
  const now = new Date();
  return isoDay(offset, new Date(now.getTime() - now.getTimezoneOffset() * 60_000));
};

/** Chữ cái đầu của tên, tối đa hai chữ, để thay ảnh chân dung. */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('');

/** "Ann, Ben and Cal" theo ngôn ngữ đang xem. */
export const joinNames = (names: string[], locale: string) =>
  new Intl.ListFormat(locale, { type: 'conjunction' }).format(names);

/** Link riêng có mã, địa chỉ đầy đủ để gửi đi. Chỉ gọi ở trình duyệt. */
export function tokenUrl(path: string, token: string): string {
  const url = new URL(path, window.location.origin);
  url.searchParams.set('token', token);
  return url.toString();
}
