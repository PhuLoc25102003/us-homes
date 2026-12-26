'use client';

import { useState } from 'react';
import { useDebouncedCallback } from 'use-debounce';
import { Input } from '@/components/ui/input';

const DELAY_MS = 300;

interface Props {
  id: string;
  value: string;
  onCommit: (value: string) => void;
  /** Chỉ nhận chữ số, mở bàn phím số trên điện thoại. */
  numeric?: boolean;
  maxLength?: number;
  /** Chưa hợp lệ, như năm mới gõ hai số, thì báo ra ngoài là rỗng và giữ nguyên chữ trong ô. */
  isValid?: (value: string) => boolean;
  'aria-describedby'?: string;
  type?: 'search';
  placeholder?: string;
  required?: boolean;
  invalid?: boolean;
  className?: string;
}

/**
 * Ô nhập gắn với URL. Chữ đang gõ nằm trong state của riêng ô này, chỉ báo ra ngoài sau khi ngừng
 * gõ `DELAY_MS`, hoặc ngay khi rời ô hay nhấn Enter. Nhờ vậy gõ phím không render lại danh sách
 * và không gọi API theo từng phím.
 */
export function DebouncedInput({
  id,
  value,
  onCommit,
  numeric = false,
  maxLength = numeric ? 9 : 100,
  isValid = () => true,
  'aria-describedby': describedBy,
  ...look
}: Props) {
  const [draft, setDraft] = useState(value);
  const [previous, setPrevious] = useState(value);
  const [sent, setSent] = useState<string | null>(null);

  // URL đổi từ nơi khác (nút Back, xoá bộ lọc) thì lấy theo URL. Giá trị do chính ô này vừa gửi
  // thì bỏ qua, để không đè lên chữ người dùng đang gõ tiếp.
  if (value !== previous) {
    setPrevious(value);
    if (value !== sent) {
      setDraft(value);
      setSent(null);
    }
  }

  const commit = useDebouncedCallback((typed: string) => {
    const next = isValid(typed) ? typed : '';
    setSent(next);
    onCommit(next);
  }, DELAY_MS);

  return (
    <Input
      {...look}
      id={id}
      inputMode={numeric ? 'numeric' : undefined}
      maxLength={maxLength}
      aria-describedby={describedBy}
      autoComplete="off"
      value={draft}
      onChange={(event) => {
        const next = numeric ? event.target.value.replace(/\D/g, '') : event.target.value;
        setDraft(next);
        commit(next.trim());
      }}
      onBlur={() => commit.flush()}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit.flush();
      }}
    />
  );
}
