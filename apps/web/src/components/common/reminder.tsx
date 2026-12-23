'use client';

import type { FollowUp } from '@homes/shared';
import { BellRing } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatDay } from '@/lib/format-day';
import type { useFollowUp } from '@/lib/use-follow-up';
import { useLocale } from '@/lib/use-locale';
import { cn, localDay } from '@/lib/utils';

interface Props extends Pick<FollowUp, 'remindOn'> {
  about: string;
  followUp: ReturnType<typeof useFollowUp>;
}

/** Ngày cần gọi lại. Tới ngày thì tin nằm trong mục "Call back today". */
export function Reminder({ about, remindOn, followUp }: Props) {
  const { t } = useTranslation();
  const locale = useLocale();
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const day = remindOn && formatDay(remindOn, locale);
  const save = (next: string | null) => {
    setIsOpen(false);
    if (next === remindOn) return;
    followUp.mutate(
      { next: { remindOn: next }, previous: { remindOn } },
      { onError: () => toast.error(t('inbox.updateFailed')) },
    );
  };
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          className={cn('h-auto text-start whitespace-normal', day && 'text-primary')}
          aria-label={day ? t('remind.setOf', { day, about }) : t('remind.addOf', { about })}
        >
          <BellRing aria-hidden className="size-5 shrink-0" />
          {day ? t('remind.set', { day }) : t('remind.add')}
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={t('remind.addOf', { about })} className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2 *:flex-auto">
          <Button variant="secondary" onClick={() => save(localDay(1))}>
            {t('remind.tomorrow')}
          </Button>
          <Button variant="secondary" onClick={() => save(localDay(7))}>
            {t('remind.week')}
          </Button>
        </div>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const picked = new FormData(event.currentTarget).get('day');
            if (typeof picked === 'string' && picked) save(picked);
          }}
        >
          <Field>
            <FieldLabel htmlFor={id}>{t('remind.day')}</FieldLabel>
            <Input
              id={id}
              type="date"
              name="day"
              required
              min={localDay(0)}
              defaultValue={remindOn && remindOn >= localDay(0) ? remindOn : ''}
            />
          </Field>
          <Button type="submit">{t('remind.save')}</Button>
        </form>
        {remindOn ? (
          <Button variant="ghost" onClick={() => save(null)}>
            {t('remind.clear')}
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
