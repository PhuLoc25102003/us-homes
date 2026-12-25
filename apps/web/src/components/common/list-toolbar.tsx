'use client';

import { Search, SlidersHorizontal } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { DebouncedInput } from './debounced-input';

export interface ToolbarFilter {
  label: string;
  /** Lựa chọn đầu tiên là mặc định, tức chưa lọc. */
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}

interface Props {
  /** Trống thì danh sách không có gì để gõ tìm. */
  search?: { label: string; value: string; onCommit: (value: string) => void };
  filters?: ToolbarFilter[];
  /** Nút chính của trang, đứng cuối hàng. */
  action?: ReactNode;
}

const isOn = ({ value, options }: ToolbarFilter) => value !== options[0]?.value;

/** Ô tìm, bộ lọc và nút chính của một danh sách quản lý. Màn hẹp thì bộ lọc gom vào một nút. */
export function ListToolbar({ search, filters = [], action }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const onCount = filters.filter(isOn).length;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {search ? (
        <div className="relative min-w-0 flex-1 sm:max-w-sm sm:min-w-64">
          <label htmlFor={`${id}-search`} className="sr-only">
            {search.label}
          </label>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 start-4 size-5 -translate-y-1/2 text-text-muted"
          />
          <DebouncedInput
            id={`${id}-search`}
            type="search"
            placeholder={search.label}
            value={search.value}
            onCommit={search.onCommit}
            className="rounded-full ps-12"
          />
        </div>
      ) : null}
      {filters.map((filter, index) => (
        <div key={filter.label} className="hidden lg:block">
          <label htmlFor={`${id}-${index}`} className="sr-only">
            {filter.label}
          </label>
          <Select
            id={`${id}-${index}`}
            shape="pill"
            searchable
            value={filter.value}
            options={filter.options}
            onValueChange={filter.onChange}
            className={cn(
              'max-w-56',
              isOn(filter) && 'border-primary bg-primary-soft hover:bg-primary-soft',
            )}
          />
        </div>
      ))}
      {filters.length > 0 ? (
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="secondary"
              className={cn(
                'px-3 lg:hidden',
                onCount > 0 && 'border-primary bg-primary-soft hover:bg-primary-soft',
              )}
            >
              <SlidersHorizontal aria-hidden className="size-5" />
              <span className="sr-only">{t('list.filters')}</span>
              {onCount > 0 ? (
                <span className="grid size-5 place-items-center rounded-full bg-primary text-small leading-none text-primary-fg">
                  {onCount}
                </span>
              ) : null}
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            aria-label={t('list.filters')}
            className="flex flex-col gap-4 lg:hidden"
          >
            {filters.map((filter, index) => (
              <Field key={filter.label}>
                <FieldLabel htmlFor={`${id}-menu-${index}`}>{filter.label}</FieldLabel>
                <Select
                  id={`${id}-menu-${index}`}
                  searchable
                  value={filter.value}
                  options={filter.options}
                  onValueChange={filter.onChange}
                />
              </Field>
            ))}
          </PopoverContent>
        </Popover>
      ) : null}
      {action ? <div className="ms-auto max-sm:w-full">{action}</div> : null}
    </div>
  );
}
