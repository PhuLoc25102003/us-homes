'use client';

import { useRef, type ComponentProps } from 'react';
import { Button } from '@/components/ui/button';

interface Props extends Omit<ComponentProps<typeof Button>, 'onClick' | 'type'> {
  /** Loại file, như thuộc tính `accept` của ô chọn file. */
  accept: string;
  multiple?: boolean;
  onPick: (files: File[]) => void;
}

/** Nút mở hộp chọn file của máy. */
export function FilePicker({ accept, multiple = false, onPick, ...props }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button type="button" onClick={() => input.current?.click()} {...props} />
      <input
        ref={input}
        type="file"
        hidden
        multiple={multiple}
        accept={accept}
        onChange={({ currentTarget }) => {
          onPick([...(currentTarget.files ?? [])]);
          // Để chọn lại đúng file vừa rồi vẫn có sự kiện.
          currentTarget.value = '';
        }}
      />
    </>
  );
}
