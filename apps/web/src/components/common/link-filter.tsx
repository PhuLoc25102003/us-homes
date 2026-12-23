import type { ReactNode } from 'react';
import { AppLink } from '@/components/common/app-link';

/** Các lựa chọn nằm chung một khung, chỉ cái đang bật có nền: thấy rõ là một nhóm mà vẫn gọn. */
const CHIP =
  'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-small whitespace-nowrap text-text-muted transition-colors hover:bg-surface-muted hover:text-text aria-current:bg-primary-soft aria-current:font-medium aria-current:text-primary aria-pressed:bg-primary-soft aria-pressed:font-medium aria-pressed:text-primary';
/** Màn hẹp thì vuốt ngang. Có đệm để vòng focus không bị cắt; `relative` để chữ ẩn trong hàng không làm trang tràn ngang. */
const ROW =
  'relative flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-border bg-surface p-1 [scrollbar-width:none]';

interface LinkFilterProps {
  label: string;
  options: { href: string; label: string; isCurrent: boolean; badge?: ReactNode }[];
}

/** Lọc một danh sách. Là link, nên bộ lọc nằm trên URL và server tải đúng danh sách. */
export function LinkFilter({ label, options }: LinkFilterProps) {
  return (
    <nav aria-label={label} className={ROW}>
      {options.map((option) => (
        <AppLink
          key={option.href}
          href={option.href}
          aria-current={option.isCurrent ? 'true' : undefined}
          className={CHIP}
        >
          {option.label}
          {option.badge}
        </AppLink>
      ))}
    </nav>
  );
}

interface ChipFilterProps<Value> {
  label: string;
  /** `count` là số mục nếu chọn lựa chọn này. */
  options: { value: Value; label: string; count?: number }[];
  value: Value;
  onChange: (value: Value) => void;
}

/** Như `LinkFilter`, cho danh sách tự tải lại ở trình duyệt. */
export function ChipFilter<Value extends string | null>({
  label,
  options,
  value,
  onChange,
}: ChipFilterProps<Value>) {
  return (
    <div role="group" aria-label={label} className={ROW}>
      {options.map((option) => (
        <button
          key={option.value ?? ''}
          type="button"
          aria-pressed={option.value === value ? true : undefined}
          onClick={() => onChange(option.value)}
          className={CHIP}
        >
          {option.label}
          {option.count === undefined ? null : <span className="tabular-nums">{option.count}</span>}
        </button>
      ))}
    </div>
  );
}
