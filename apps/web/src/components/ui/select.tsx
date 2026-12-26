'use client';

import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { Combobox } from './combobox';
import { PANEL } from './popover';

const SHAPES = {
  /** Trong form: cùng khung với `Input`. */
  field: 'w-full rounded-md px-3',
  /** Đứng cạnh danh sách để lọc, sắp xếp: cùng dáng với nút mở bảng chọn. */
  pill: 'rounded-full px-4 font-medium hover:bg-surface-muted',
};

/** Nhiều hơn chừng này thì cuộn tìm một tên lâu hơn gõ nó. */
const SEARCH_FROM = 20;

/** Radix không nhận mục có giá trị rỗng, nên "Tất cả" mang giá trị này ở bên trong. */
const NO_VALUE = '__none';
const toItem = (value: string) => value || NO_VALUE;

interface Props<Value extends string> {
  /** Khớp `htmlFor` của nhãn. */
  id: string;
  options: { value: Value; label: string }[];
  value?: Value;
  onValueChange?: (value: Value) => void;
  onBlur?: () => void;
  ref?: Ref<HTMLButtonElement>;
  shape?: keyof typeof SHAPES;
  className?: string;
  /** Danh sách dài ra theo dữ liệu, như người hay công ty: nhiều quá 20 mục thì có ô gõ để tìm. */
  searchable?: boolean;
  /** Tên ô khi gửi form HTML thường. Có tên thì khi tắt JS sẽ hiện `select` của trình duyệt. */
  name?: string;
  /** Tên đọc được của `select` lúc tắt JS. Bắt buộc khi có `name`. */
  label?: string;
  required?: boolean;
  invalid?: boolean;
  'aria-describedby'?: string;
}

/** Danh sách chọn một, dùng chung toàn web. Phím mũi tên, gõ chữ để tìm và Esc do Radix lo. */
export function Select<Value extends string>({
  id,
  options,
  value,
  onValueChange,
  onBlur,
  ref,
  shape = 'field',
  className,
  searchable = false,
  name,
  label,
  required,
  invalid,
  'aria-describedby': describedBy,
}: Props<Value>) {
  const { i18n } = useTranslation();
  const [picked, setPicked] = useState(options[0]?.value);
  const current = value ?? picked;
  const onPick = (item: string) => {
    const next = options.find((option) => toItem(option.value) === item);
    if (!next) return;
    setPicked(next.value);
    onValueChange?.(next.value);
  };
  const look = cn(
    'min-h-11 items-center justify-between gap-2 border border-border-strong bg-surface py-2 text-body whitespace-nowrap text-text',
    SHAPES[shape],
    invalid && 'border-danger',
    className,
  );
  const state = {
    'aria-required': required || undefined,
    'aria-invalid': invalid || undefined,
    'aria-describedby': describedBy,
  };

  if (searchable && options.length > SEARCH_FROM) {
    return (
      <Combobox
        id={id}
        ref={ref}
        options={options}
        value={current}
        onPick={(next) => onPick(toItem(next))}
        onBlur={onBlur}
        className={look}
        {...state}
      />
    );
  }

  return (
    <>
      <SelectPrimitive.Root dir={i18n.dir()} value={toItem(current ?? '')} onValueChange={onPick}>
        <SelectPrimitive.Trigger
          ref={ref}
          id={id}
          onBlur={onBlur}
          {...state}
          className={cn('group/select flex cursor-pointer', look, name && 'no-script:hidden')}
        >
          {/* Ghi chữ ở đây để HTML từ server đã có sẵn, không chờ JS. */}
          <span className="truncate">
            <SelectPrimitive.Value>
              {options.find((option) => option.value === current)?.label}
            </SelectPrimitive.Value>
          </span>
          <SelectPrimitive.Icon asChild>
            <ChevronDown
              aria-hidden
              className="size-4 shrink-0 transition-transform group-data-[state=open]/select:rotate-180"
            />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            align="start"
            sideOffset={8}
            collisionPadding={16}
            className={cn(
              PANEL,
              // Phải nổi trên cả hộp thoại.
              'z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) origin-(--radix-select-content-transform-origin) overflow-hidden',
            )}
          >
            <SelectPrimitive.Viewport className="p-2">
              {options.map((option) => (
                <SelectPrimitive.Item
                  key={option.value}
                  value={toItem(option.value)}
                  className="flex min-h-11 cursor-pointer items-center justify-between gap-6 rounded-md px-3 py-2 outline-none! select-none data-highlighted:bg-primary-soft data-[state=checked]:font-medium"
                >
                  <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator>
                    <Check aria-hidden className="size-4 text-primary" />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
      {name ? (
        <select
          name={name}
          aria-label={label}
          value={current}
          onChange={(event) => onPick(toItem(event.target.value))}
          className={cn('hidden no-script:block', look)}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : null}
    </>
  );
}
