import { Newsreader, Schibsted_Grotesk } from 'next/font/google';

/** Tiêu đề lớn. Trục `opsz` làm nét mảnh hơn khi chữ to. */
const newsreader = Newsreader({
  subsets: ['latin'],
  axes: ['opsz'],
  variable: '--font-newsreader',
});

/** Giá, nội dung, nút, nhãn, logo. */
const schibsted = Schibsted_Grotesk({ subsets: ['latin'], variable: '--font-schibsted' });

/** Next tải font lúc build và tự phục vụ, nên CSP giữ `font-src 'self'`. */
export const fontVariables = `${newsreader.variable} ${schibsted.variable}`;
