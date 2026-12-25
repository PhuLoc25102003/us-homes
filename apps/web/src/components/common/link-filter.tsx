import { ScrollRow } from './scroll-row';

/** Các lựa chọn nằm chung một khung, chỉ cái đang bật có nền: thấy rõ là một nhóm mà vẫn gọn. */
const CHIP =
  'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-small whitespace-nowrap text-text-muted transition-colors hover:bg-surface-muted hover:text-text aria-pressed:bg-primary-soft aria-pressed:font-medium aria-pressed:text-primary';
interface ChipFilterProps<Value> {
  label: string;
  /** `count` là số mục nếu chọn lựa chọn này. */
  options: { value: Value; label: string; count?: number }[];
  value: Value;
  onChange: (value: Value) => void;
}

/** Lọc một danh sách tự tải lại ở trình duyệt. */
export function ChipFilter<Value extends string | null>({
  label,
  options,
  value,
  onChange,
}: ChipFilterProps<Value>) {
  return (
    <ScrollRow
      role="group"
      aria-label={label}
      frameClassName="w-fit border border-border bg-surface"
      edgeClassName="from-surface"
      className="gap-1"
    >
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
    </ScrollRow>
  );
}
