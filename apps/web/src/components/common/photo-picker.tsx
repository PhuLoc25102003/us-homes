'use client';

import { PHOTO_TYPES } from '@homes/shared';
import { useRef, type ComponentProps } from 'react';
import { Button } from '@/components/ui/button';

interface Props extends Omit<ComponentProps<typeof Button>, 'onClick' | 'type'> {
  multiple?: boolean;
  onPick: (files: File[]) => void;
}

/** Nút mở hộp chọn ảnh của máy. iPhone tự đổi HEIC sang JPEG vì `accept` không có HEIC. */
export function PhotoPicker({ multiple = false, onPick, ...props }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button type="button" onClick={() => input.current?.click()} {...props} />
      <input
        ref={input}
        type="file"
        hidden
        multiple={multiple}
        accept={PHOTO_TYPES.join(',')}
        onChange={({ currentTarget }) => {
          onPick([...(currentTarget.files ?? [])]);
          // Để chọn lại đúng file vừa rồi vẫn có sự kiện.
          currentTarget.value = '';
        }}
      />
    </>
  );
}
