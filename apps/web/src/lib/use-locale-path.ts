'use client';

import { localePath } from './locale-path';
import { useLocale } from './use-locale';

/** Hàm thêm tiền tố ngôn ngữ hiện tại vào đường dẫn nội bộ. */
export function useLocalePath() {
  const locale = useLocale();
  return (path: string) => localePath(locale, path);
}
