import type { ReactNode } from 'react';

interface Props<T extends string | number> {
  /** Tên nhóm, dùng cho `name` của radio nên phải khác nhau trên một trang. */
  name: string;
  legend: string;
  options: { value: T | null; label: ReactNode }[];
  value: T | null;
  onChange: (value: T | null) => void;
}

/** Hình của một lựa chọn, bọc quanh `input` ẩn. */
export const PILL =
  'inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full border border-border-strong px-4 outline-offset-2 outline-focus transition-colors hover:bg-surface-muted has-checked:border-primary has-checked:bg-primary has-checked:text-primary-fg has-disabled:cursor-not-allowed has-disabled:border-dashed has-disabled:text-text-muted has-disabled:hover:bg-transparent has-focus-visible:outline-3';

/** Chọn một trong vài lựa chọn ngắn. Là radio thật nên dùng được phím mũi tên. */
export function ChoicePills<T extends string | number>({
  name,
  legend,
  options,
  value,
  onChange,
}: Props<T>) {
  return (
    <fieldset>
      <legend className="mb-2 text-small text-text-muted">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={String(option.value)} className={PILL}>
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
