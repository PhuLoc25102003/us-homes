'use client';

import { Command as CommandPrimitive } from 'cmdk';
import { MapPin, X } from 'lucide-react';
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Command, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { useAreas } from '../hooks';
import { formatPlace, matchAreas, parsePlace, type Place } from '../place';

/** Giá trị của dòng "tìm đúng chữ đã gõ". */
const TYPED_ROW = 'typed';
const MOVE_KEYS = ['ArrowDown', 'ArrowUp', 'Home', 'End'];

interface PlaceFieldProps {
  /** Nơi đã chọn, hiện trong ô khi khách không gõ. */
  value: string;
  onPick: (place: Place) => void;
  /** Tìm đúng chữ đã gõ. `null` khi khách bấm Enter mà chưa sửa gì. */
  onSearch: (text: string | null) => void;
  /** Có tên thì là ô của form: rời ô vẫn giữ chữ đã gõ. Không có thì trả về nơi đang tìm. */
  name?: string;
  label: ReactNode;
  placeholder: string;
  clearVariant: 'ghost' | 'onBrand';
  className?: string;
  labelClassName?: string;
  inputClassName: string;
}

/**
 * Ô nơi chốn: gõ thẳng vào ô, bên dưới là nơi đang có nhà bán. Enter chọn dòng đang sáng; chưa gõ và
 * chưa rê tới danh sách thì không dòng nào sáng, dù cmdk luôn chọn sẵn dòng đầu.
 */
function PlaceField({
  value,
  onPick,
  onSearch,
  name,
  label,
  placeholder,
  clearVariant,
  className,
  labelClassName,
  inputClassName,
}: PlaceFieldProps) {
  const { t } = useTranslation();
  const { data: areas = [] } = useAreas();
  const field = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  /** Dòng khách tự rê hoặc bấm phím tới. `null` thì dòng đầu sáng, kể cả khi gợi ý tải về muộn. */
  const [pointed, setPointed] = useState<string | null>(null);

  const text = draft ?? value;
  const typed = parsePlace(draft ?? '');
  const typedName = formatPlace(typed);
  const matches = matchAreas(areas, draft ?? '');
  const isKnown = matches.some((area) => formatPlace({ ...area, zip: null }) === typedName);
  const hasTypedRow = typedName !== '' && !isKnown;
  // Gõ "TX" là muốn cả bang, không phải thành phố đầu tiên trong bang.
  const isTypedFirst = hasTypedRow && typed.state !== null && typed.city === null;
  const [firstMatch] = matches;
  const firstRow =
    isTypedFirst || !firstMatch ? TYPED_ROW : formatPlace({ ...firstMatch, zip: null });
  const isListed = isOpen && (hasTypedRow || matches.length > 0);
  const isActive = isListed && (pointed !== null || typedName !== '');

  const setOpen = (next: boolean) => {
    setIsOpen(next);
    setPointed(null);
  };
  const pick = (place: Place) => {
    onPick(place);
    setDraft(null);
    setOpen(false);
  };
  const search = () => {
    onSearch(draft);
    if (!name) setDraft(null);
    setOpen(false);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing || event.target !== input.current) return;
    if (isActive) {
      if (MOVE_KEYS.includes(event.key)) setPointed((row) => row ?? firstRow);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      search();
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setIsOpen(true);
      setPointed(firstRow);
    }
  };

  const typedRow = hasTypedRow ? (
    <CommandItem value={TYPED_ROW} onSelect={search}>
      {t('filters.placeTyped', { place: typedName })}
    </CommandItem>
  ) : null;

  return (
    <Command
      shouldFilter={false}
      label={t('filters.place')}
      value={pointed ?? firstRow}
      onValueChange={(row) => setPointed((current) => (current === null ? null : row))}
      onKeyDown={onKeyDown}
      className={className}
    >
      <Popover open={isListed} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <div ref={field} className="relative">
            <label className={labelClassName}>
              {label}
              <CommandPrimitive.Input
                ref={input}
                name={name}
                value={text}
                onValueChange={(next) => {
                  setDraft(next);
                  setOpen(true);
                }}
                onFocus={(event) => {
                  event.target.select();
                  setOpen(true);
                }}
                onClick={() => setIsOpen(true)}
                onBlur={name ? undefined : () => setDraft(null)}
                placeholder={placeholder}
                maxLength={100}
                enterKeyHint="search"
                className={cn('block w-full truncate pe-11', inputClassName)}
                asChild
              >
                {/* cmdk luôn báo danh sách đang mở; ghi đè cho đúng với trình đọc màn hình. */}
                <input
                  {...(isListed ? null : { 'aria-expanded': false, 'aria-controls': undefined })}
                  {...(isActive ? null : { 'aria-activedescendant': undefined })}
                />
              </CommandPrimitive.Input>
            </label>
            {text ? (
              <Button
                variant={clearVariant}
                size="icon"
                aria-label={t('filters.clearPlace')}
                className={cn('absolute end-0', name ? 'bottom-1.5' : 'bottom-0')}
                onClick={() => {
                  pick(parsePlace(''));
                  input.current?.focus();
                }}
              >
                <X aria-hidden className="size-5" />
              </Button>
            ) : null}
          </div>
        </PopoverAnchor>
        <PopoverContent
          aria-label={t('filters.place')}
          className="w-(--radix-popover-trigger-width) p-0"
          // Con trỏ chữ ở lại ô nhập; bấm vào chính ô đó không tính là bấm ra ngoài.
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (field.current?.contains(event.target as Node)) event.preventDefault();
          }}
        >
          <CommandList
            label={t('filters.place')}
            // Chạy trước khi cmdk báo dòng dưới con trỏ.
            onPointerMoveCapture={() => setPointed((row) => row ?? firstRow)}
            // Giữ focus ở ô nhập, nếu không chữ đang gõ mất trước khi bấm kịp dòng gợi ý.
            onMouseDown={(event) => event.preventDefault()}
            className={isActive ? undefined : '**:data-[selected=true]:bg-transparent'}
          >
            {isTypedFirst ? typedRow : null}
            {matches.map(({ city, state, count }) => {
              const place = { city, state, zip: null };
              const placeName = formatPlace(place);
              return (
                <CommandItem key={placeName} value={placeName} onSelect={() => pick(place)}>
                  <span className="font-medium">{placeName}</span>
                  <span className="text-small text-text-muted">{t('search.count', { count })}</span>
                </CommandItem>
              );
            })}
            {isTypedFirst ? null : typedRow}
          </CommandList>
        </PopoverContent>
      </Popover>
    </Command>
  );
}

/** Ô nơi chốn ở trang tìm nhà: chọn là tìm ngay. */
export function PlaceSearch({
  place,
  onChange,
}: {
  place: Place;
  onChange: (place: Place) => void;
}) {
  const { t } = useTranslation();
  return (
    <PlaceField
      value={formatPlace(place)}
      onPick={onChange}
      onSearch={(text) => {
        if (text !== null) onChange(parsePlace(text));
      }}
      label={
        <>
          <span className="sr-only">{t('filters.place')}</span>
          <MapPin
            aria-hidden
            className="pointer-events-none absolute top-3 start-4 size-5 text-text-muted"
          />
        </>
      }
      placeholder={t('filters.placeHint')}
      clearVariant="ghost"
      className="min-w-0 flex-1 lg:w-60 lg:flex-none"
      inputClassName="min-h-11 rounded-full border border-border-strong bg-surface ps-11 font-medium placeholder:text-text-muted"
    />
  );
}

/** Ô nơi chốn của form trang chủ: vẫn là ô nhập thường, gửi được khi tắt JS. */
export function HomePlaceField({
  labelClassName,
  inputClassName,
}: {
  labelClassName: string;
  inputClassName: string;
}) {
  const { t } = useTranslation();
  const field = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState('');
  return (
    <div ref={field}>
      <PlaceField
        name="city"
        value={value}
        onPick={(place) => setValue(formatPlace(place))}
        onSearch={() => field.current?.closest('form')?.requestSubmit()}
        label={t('filters.place')}
        placeholder={t('home.placeholder')}
        clearVariant="onBrand"
        labelClassName={labelClassName}
        inputClassName={inputClassName}
      />
    </div>
  );
}
