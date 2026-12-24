'use client';

import { PHOTO_TYPES } from '@homes/shared';
import type { ComponentProps } from 'react';
import { FilePicker } from './file-picker';

/** Nút mở hộp chọn ảnh của máy. iPhone tự đổi HEIC sang JPEG vì `accept` không có HEIC. */
export function PhotoPicker(props: Omit<ComponentProps<typeof FilePicker>, 'accept'>) {
  return <FilePicker accept={PHOTO_TYPES.join(',')} {...props} />;
}
