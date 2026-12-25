'use client';

import { useId } from 'react';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { cn, formatNumber, formatUsd } from '@/lib/utils';

/** "50,000" và "$50,000" đều là 50000. Ô trống là chưa nhập. */
export function parseAmount(text: string | undefined): number | undefined {
  const digits = (text ?? '').replace(/[$,%\s]/g, '');
  return digits === '' ? undefined : Number(digits);
}

interface AmountFieldProps {
  label: string;
  /** Chữ khách đang gõ, `undefined` khi chưa sửa. */
  typed: string | undefined;
  /** Số hiện khi chưa sửa. */
  start: number;
  onChange: (text: string | undefined) => void;
  shape?: 'pill';
}

/** Ô số tiền hoặc phần trăm có sẵn một con số để sửa. */
export function AmountField({ label, typed, start, onChange, shape }: AmountFieldProps) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        shape={shape}
        inputMode="decimal"
        autoComplete="off"
        maxLength={12}
        value={typed ?? formatNumber(start)}
        onChange={(event) => onChange(event.target.value)}
        // Để trống rồi rời ô thì hiện lại số ban đầu.
        onBlur={() => {
          if (typed?.trim() === '') onChange(undefined);
        }}
      />
    </Field>
  );
}

interface AmountRowsProps {
  title: string;
  rows: { label: string; note?: string | null; value: number; isTotal?: boolean }[];
}

/** Các khoản tiền cộng lại thành một tổng. */
export function AmountRows({ title, rows }: AmountRowsProps) {
  return (
    <div>
      <h3 className="font-semibold">{title}</h3>
      <dl className="mt-2">
        {rows.map(({ label, note, value, isTotal }) => (
          <div
            key={label}
            className={cn(
              'flex items-baseline justify-between gap-4 border-t border-border py-2',
              isTotal && 'font-semibold',
            )}
          >
            <dt>
              {label}
              {note ? <span className="block text-small text-text-muted">{note}</span> : null}
            </dt>
            <dd dir="ltr">{formatUsd(value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
