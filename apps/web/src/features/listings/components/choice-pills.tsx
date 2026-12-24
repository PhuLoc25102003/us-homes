import type { ReactNode } from 'react';

interface Props<T extends string | number> {
  /** Tên nhóm, dùng cho `name` của radio nên phải khác nhau trên một trang. */
  name: string;
  legend: string;
  options: { value: T | null; label: ReactNode }[];
  value: T | null;
  onChange: (value: T | null) => void;
  /** Các ô dính liền thành một thanh, cho dãy số ngắn. */
  isJoined?: boolean;
}

/** Hình của một lựa chọn, bọc quanh `input` ẩn. */
export const PILL =
  'inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full border border-border-strong px-4 outline-offset-2 outline-focus transition-colors hover:bg-surface-muted has-checked:border-primary has-checked:bg-primary has-checked:text-primary-fg has-disabled:cursor-not-allowed has-disabled:border-dashed has-disabled:text-text-muted has-disabled:hover:bg-transparent has-focus-visible:outline-3';

const SEGMENT =
  'inline-flex min-h-11 min-w-0 flex-1 cursor-pointer items-center justify-center border border-border-strong -ms-px first:ms-0 first:rounded-s-lg last:rounded-e-lg px-1 outline-offset-2 outline-focus transition-colors hover:bg-surface-muted has-checked:z-1 has-checked:border-primary has-checked:bg-primary-soft has-checked:font-semibold has-focus-visible:z-1 has-focus-visible:outline-3';

/** Chọn một trong vài lựa chọn ngắn. Là radio thật nên dùng được phím mũi tên. */
export function ChoicePills<T extends string | number>({
  name,
  legend,
  options,
  value,
  onChange,
  isJoined = false,
}: Props<T>) {
  const canClear = options.some((option) => option.value === null);
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{legend}</legend>
      <div className={isJoined ? 'flex *:relative' : 'flex flex-wrap gap-2'}>
        {options.map((option) => (
          <label key={String(option.value)} className={isJoined ? SEGMENT : PILL}>
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              // Bấm lại ô đang chọn là bỏ chọn, khi nhóm có lựa chọn trống.
              onClick={() => {
                if (canClear && option.value === value) onChange(null);
              }}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
