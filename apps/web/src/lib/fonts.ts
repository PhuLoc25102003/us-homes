import { Hanken_Grotesk, Newsreader, Schibsted_Grotesk } from 'next/font/google';

/** Tiêu đề lớn. Trục `opsz` làm nét mảnh hơn khi chữ to. */
const newsreader = Newsreader({
  subsets: ['latin'],
  axes: ['opsz'],
  variable: '--font-newsreader',
});

/** Giá, nội dung, nút, nhãn, logo. */
const schibsted = Schibsted_Grotesk({ subsets: ['latin'], variable: '--font-schibsted' });

/** Thay Schibsted ở trang tiếng Việt, vì Schibsted thiếu chữ có dấu như "ạ", "ế" (`globals.css`). */
const hanken = Hanken_Grotesk({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-hanken',
  preload: false,
});

/**
 * Đặt lên phần tử chỉ có chữ Latin, như tên thành phố Mỹ, để dùng Newsreader cả ở trang tiếng Trung, Hàn, Ả Rập
 * (`font-(family-name:--font-newsreader)`).
 */
export const latinDisplay = newsreader.variable;

/** Next tải font lúc build và tự phục vụ, nên CSP giữ `font-src 'self'`. */
export const fontVariables = `${newsreader.variable} ${schibsted.variable} ${hanken.variable}`;
