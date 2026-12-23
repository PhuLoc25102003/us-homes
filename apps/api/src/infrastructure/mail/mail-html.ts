import type { AppLocale } from '@homes/shared';

/** Khung HTML chung của mọi mail. Tiếng Ả Rập đọc từ phải sang trái. */
export function mailHtml(locale: AppLocale, body: string): string {
  const dir = locale === 'ar' ? ' dir="rtl"' : '';
  return `<!doctype html><html lang="${locale}"${dir}><body style="font-family:sans-serif;line-height:1.5">${body}</body></html>`;
}
