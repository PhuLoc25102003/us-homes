import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Khai báo token cỡ chữ riêng để `text-small` không bị hiểu nhầm là màu chữ.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['hero', 'section', 'city', 'price', 'h1', 'h2', 'h3', 'body', 'small', 'tiny'],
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
/** Số có dấu phân cách hàng nghìn, ví dụ diện tích `1,500`. */
export const formatNumber = (value: number) => integer.format(value);
