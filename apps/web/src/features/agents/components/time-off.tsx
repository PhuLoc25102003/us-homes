'use client';

import { MAX_AWAY_DAYS } from '@homes/shared';
import { Palmtree } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { SettingsSection } from '@/components/common/settings-section';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatDay } from '@/lib/format-day';
import { useLocale } from '@/lib/use-locale';
import { localDay } from '@/lib/utils';
import { useAgentProfile, useSetAway } from '../hooks';

interface Props {
  /** Trống là chính mình. */
  id?: string;
  awayUntil: string | null;
}

/** Đặt hoặc bỏ ngày nghỉ. Hết ngày thì tự đi làm lại nên không cần nhớ tắt. */
export function TimeOff({ id, awayUntil }: Props) {
  const { t } = useTranslation();
  const locale = useLocale();
  const inputId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const setAway = useSetAway(id);
  const save = (until: string | null) =>
    setAway.mutate(until, {
      onSuccess: () => {
        setIsOpen(false);
        toast.success(
          until ? t('away.saved', { day: formatDay(until, locale) }) : t('away.cleared'),
        );
      },
      onError: () => toast.error(t('staff.changeError')),
    });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button variant="secondary" className="h-auto text-start whitespace-normal">
            <Palmtree aria-hidden className="size-5 shrink-0" />
            {awayUntil ? t('away.until', { day: formatDay(awayUntil, locale) }) : t('away.set')}
          </Button>
        </PopoverTrigger>
        <PopoverContent aria-label={t('away.title')}>
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const picked = new FormData(event.currentTarget).get('until');
              if (typeof picked === 'string' && picked) save(picked);
            }}
          >
            <Field>
              <FieldLabel htmlFor={inputId}>{t('away.lastDay')}</FieldLabel>
              <Input
                id={inputId}
                type="date"
                name="until"
                required
                min={localDay(0)}
                max={localDay(MAX_AWAY_DAYS)}
                defaultValue={awayUntil ?? ''}
              />
            </Field>
            <Button type="submit" loading={setAway.isPending}>
              {t('away.save')}
            </Button>
          </form>
        </PopoverContent>
      </Popover>
      {awayUntil ? (
        <Button variant="ghost" loading={setAway.isPending} onClick={() => save(null)}>
          {t('away.back')}
        </Button>
      ) : null}
    </div>
  );
}

/** Phần báo nghỉ của chính mình, trên trang hồ sơ. Tải hay lỗi thì form hồ sơ ngay dưới đã báo. */
export function OwnTimeOff() {
  const { t } = useTranslation();
  const { data: profile } = useAgentProfile();
  if (!profile) return null;
  return (
    <SettingsSection id="time-off" title={t('away.title')}>
      <p className="text-text-muted">{t('away.hint')}</p>
      <TimeOff awayUntil={profile.awayUntil} />
    </SettingsSection>
  );
}
