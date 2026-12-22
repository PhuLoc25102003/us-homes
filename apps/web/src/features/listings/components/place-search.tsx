'use client';

import { MapPin } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Command, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useAreas } from '../hooks';
import { formatPlace, parsePlace, type Place } from '../place';

interface Props {
  place: Place;
  onChange: (place: Place) => void;
}

function Suggestions({ place, onChange }: Props) {
  const { t } = useTranslation();
  const { data: areas = [], isPending } = useAreas();
  const [text, setText] = useState('');
  const typed = text.trim();
  const matches = areas.filter((area) =>
    formatPlace({ ...area, zip: null })
      .toLowerCase()
      .includes(typed.toLowerCase()),
  );
  return (
    <Command shouldFilter={false} label={t('filters.place')}>
      <CommandInput
        value={text}
        onValueChange={setText}
        placeholder={t('filters.placeHint')}
        maxLength={100}
      />
      <CommandList label={t('filters.place')}>
        {matches.map((area) => {
          const target = { city: area.city, state: area.state, zip: null };
          return (
            <CommandItem
              key={formatPlace(target)}
              value={formatPlace(target)}
              onSelect={() => onChange(target)}
            >
              <span className="font-medium">{formatPlace(target)}</span>
              <span className="text-small text-text-muted">
                {t('search.count', { count: area.count })}
              </span>
            </CommandItem>
          );
        })}
        {typed ? (
          <CommandItem value="typed" onSelect={() => onChange(parsePlace(typed))}>
            {t('filters.placeTyped', { place: formatPlace(parsePlace(typed)) })}
          </CommandItem>
        ) : formatPlace(place) && !isPending ? (
          // Chờ gợi ý tải xong mới hiện: dòng đầu tiên được chọn sẵn, Enter sẽ xoá nơi đang tìm.
          <CommandItem value="anywhere" onSelect={() => onChange(parsePlace(''))}>
            {t('filters.anywhere')}
          </CommandItem>
        ) : null}
      </CommandList>
    </Command>
  );
}

/** Một ô cho mọi cách nói nơi chốn: thành phố, bang hoặc ZIP. */
export function PlaceSearch({ place, onChange }: Props) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="secondary" className="w-full justify-start sm:w-72">
          <MapPin aria-hidden className="size-5 shrink-0 text-text-muted" />
          {formatPlace(place) ? <span className="sr-only">{t('filters.place')}: </span> : null}
          <span className="truncate">{formatPlace(place) || t('filters.placeHint')}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={t('filters.place')} className="p-0 sm:w-96">
        <Suggestions
          place={place}
          onChange={(next) => {
            onChange(next);
            setIsOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
