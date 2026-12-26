'use client';

import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { useClientHomes } from '@/lib/use-client-homes';
import { cn } from '@/lib/utils';
import { DebouncedInput } from './debounced-input';

interface HomeFieldProps {
  /** `id` của ô gõ địa chỉ. */
  id?: string;
  /** Đang chọn nhà nào. */
  label: string;
  value: string;
  onChange: (listingId: string) => void;
  error?: string | null;
  required?: boolean;
}

/** Gõ địa chỉ rồi chọn trong năm nhà khớp nhất: công ty có vài nghìn nhà vẫn nhanh như vài nhà. */
export function HomeField({
  id: ownId,
  label,
  value,
  onChange,
  error = null,
  required = false,
}: HomeFieldProps) {
  const { t } = useTranslation();
  const newId = useId();
  const id = ownId ?? newId;
  const [text, setText] = useState('');
  const homes = useClientHomes(text);
  return (
    <fieldset
      className="flex min-w-0 flex-col gap-2"
      aria-describedby={error ? `${id}-error` : undefined}
    >
      <legend className={cn('mb-1 text-small font-medium', required && 'required-mark')}>
        {label}
      </legend>
      <label htmlFor={id} className="sr-only">
        {t('client.homeSearch')}
      </label>
      <DebouncedInput
        id={id}
        type="search"
        placeholder={t('client.homeSearch')}
        required={required}
        invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        value={text}
        onCommit={(next) => {
          setText(next);
          // Nhà đã chọn có thể không còn trong danh sách mới.
          if (next !== text) onChange('');
        }}
      />
      {homes.isPending ? <Skeleton className="h-28" /> : null}
      {homes.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-small">
          {t('client.homesFailed')}
          <Button variant="secondary" onClick={() => void homes.refetch()}>
            {t('states.retry')}
          </Button>
        </div>
      ) : null}
      {homes.data?.length === 0 ? (
        <p role="status" className="text-small text-text-muted">
          {t('client.homesEmpty')}
        </p>
      ) : null}
      <div className="flex flex-col empty:hidden" aria-busy={homes.isPlaceholderData || undefined}>
        {homes.data?.map((home) => (
          <label
            key={home.id}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 py-2 hover:bg-surface-muted has-checked:bg-primary-soft has-checked:font-medium"
          >
            <input
              type="radio"
              name={`${id}-home`}
              className="size-5 shrink-0"
              checked={home.id === value}
              onChange={() => onChange(home.id)}
            />
            <span className="min-w-0 break-words">
              {home.addressLine}, {home.city}, {home.state}
            </span>
          </label>
        ))}
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </fieldset>
  );
}
