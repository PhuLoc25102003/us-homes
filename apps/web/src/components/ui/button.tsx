import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import type { ButtonHTMLAttributes, Ref } from 'react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-[color,background-color,scale] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-fg hover:bg-primary-hover',
        secondary: 'border border-border-strong bg-surface text-text hover:bg-surface-muted',
        ghost: 'text-text hover:bg-surface-muted',
        highlight: 'bg-highlight font-semibold text-highlight-fg hover:bg-highlight-hover',
        light: 'bg-brand-fg font-semibold text-brand hover:bg-brand-fg/90',
        onBrand: 'text-brand-fg hover:bg-brand-fg/10',
        // Màu do Google và Apple quy định.
        google: 'border border-google-border bg-google text-google-fg hover:bg-google-hover',
        apple: 'border border-google-border bg-apple text-apple-fg hover:bg-apple-hover',
        danger: 'border border-danger text-danger hover:bg-danger-soft',
      },
      size: { default: 'px-4 py-2', lg: 'min-h-13 px-6 py-3', icon: 'size-11' },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  },
);

interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Render class của nút lên phần tử con, ví dụ `Link`. */
  asChild?: boolean;
  /** Giữ nguyên kích thước, hiện vòng xoay và khoá bấm. */
  loading?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({
  asChild = false,
  children,
  className,
  disabled,
  loading = false,
  size,
  type = 'button',
  variant,
  ...props
}: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className);
  if (asChild) {
    return (
      <Slot className={classes} {...props}>
        {children}
      </Slot>
    );
  }
  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <LoaderCircle aria-hidden className="size-4 animate-spin" /> : null}
      {children}
    </button>
  );
}
