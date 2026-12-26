'use client';

import { Command as CommandPrimitive } from 'cmdk';
import { Check, ChevronDown, Search } from 'lucide-react';
import { useId, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { Command, CommandItem, CommandList } from './command';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

/** Vẽ thêm nữa cũng không ai cuộn tới; gõ vài chữ thì ra. */
const MAX_SHOWN = 50;

/** Gõ không dấu vẫn ra tên có dấu. */
const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase().trim();

interface Props<Value extends string> {
  id: string;
  options: { value: Value; label: string }[];
  value?: Value;
  onPick: (value: Value) => void;
  onBlur?: () => void;
  ref?: Ref<HTMLButtonElement>;
  className?: string;
  'aria-required'?: boolean;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}

/** Danh sách chọn một có ô gõ để tìm. Không dùng thẳng: đặt `searchable` cho `Select`. */
export function Combobox<Value extends string>({
  id,
  options,
  value,
  onPick,
  onBlur,
  ref,
  className,
  ...state
}: Props<Value>) {
  const { t } = useTranslation();
  const listId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [text, setText] = useState('');
  const matches = options.filter(({ label }) => plain(label).includes(plain(text)));
  const setOpen = (next: boolean) => {
    setIsOpen(next);
    setText('');
  };

  return (
    // `modal`: nằm trong hộp thoại vẫn cuộn được danh sách.
    <Popover modal open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger
        ref={ref}
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-controls={isOpen ? listId : undefined}
        onBlur={onBlur}
        {...state}
        className={cn('group/select flex cursor-pointer', className)}
      >
        <span className="truncate">{options.find((option) => option.value === value)?.label}</span>
        <ChevronDown
          aria-hidden
          className="size-4 shrink-0 transition-transform group-data-[state=open]/select:rotate-180"
        />
      </PopoverTrigger>
      <PopoverContent
        aria-label={t('list.choose')}
        // Phải nổi trên cả hộp thoại.
        className="z-50 flex w-max min-w-(--radix-popover-trigger-width) flex-col overflow-hidden p-0"
      >
        <Command shouldFilter={false} label={t('list.search')} className="flex min-h-0 flex-col">
          <div className="relative shrink-0 border-b border-border">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 start-4 size-5 -translate-y-1/2 text-text-muted"
            />
            <CommandPrimitive.Input
              value={text}
              onValueChange={setText}
              placeholder={t('list.search')}
              className="min-h-12 w-full rounded-t-lg bg-transparent pe-4 ps-12 -outline-offset-4 placeholder:text-text-muted"
            />
          </div>
          <CommandList id={listId} label={t('list.choose')} className="min-h-0">
            {matches.slice(0, MAX_SHOWN).map((option) => (
              <CommandItem
                key={option.value}
                // cmdk không nhận giá trị rỗng, và hai dòng trùng giá trị thì cùng sáng.
                value={`option-${option.value}`}
                onSelect={() => {
                  onPick(option.value);
                  setOpen(false);
                }}
              >
                <span className={cn('break-words', option.value === value && 'font-medium')}>
                  {option.label}
                </span>
                {option.value === value ? (
                  <Check aria-hidden className="size-4 shrink-0 text-primary" />
                ) : null}
              </CommandItem>
            ))}
          </CommandList>
          <p role="status" className="shrink-0 px-5 py-3 text-small text-text-muted empty:hidden">
            {matches.length === 0
              ? t('list.noMatch')
              : matches.length > MAX_SHOWN
                ? t('list.typeMore', { count: MAX_SHOWN, total: matches.length })
                : null}
          </p>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
