'use client';

import { MAX_AWAY_DAYS, type Away } from '@homes/shared';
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

interface Props extends Away {
  /** Trống là chính mình. */
  id?: string;
}

interface FormProps extends Away {
  isSaving: boolean;
  onSave: (from: string, until: string) => void;
}

/** Nằm trong bảng chỉ dựng khi mở, nên lần mở nào cũng bắt đầu từ kỳ nghỉ đang lưu. */
function TimeOffForm({ awayFrom, awayUntil, isSaving, onSave }: FormProps) {
  const { t } = useTranslation();
  const id = useId();
  const today = localDay(0);
  const [from, setFrom] = useState(awayFrom ?? today);
  const [until, setUntil] = useState(awayUntil ?? '');
  const max = localDay(MAX_AWAY_DAYS);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(from, until);
      }}
    >
      <Field>
        <FieldLabel htmlFor={`${id}-from`}>{t('away.firstDay')}</FieldLabel>
        <Input
          id={`${id}-from`}
          type="date"
          required
          min={today}
          max={max}
          value={from}
          onChange={(event) => setFrom(event.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-until`}>{t('away.lastDay')}</FieldLabel>
        <Input
          id={`${id}-until`}
          type="date"
          required
          min={from > today ? from : today}
          max={max}
          value={until}
          onChange={(event) => setUntil(event.target.value)}
        />
      </Field>
      <Button type="submit" loading={isSaving}>
        {t('away.save')}
      </Button>
    </form>
  );
}

/** Đặt hoặc bỏ kỳ nghỉ, một ngày hay nhiều ngày. Hết ngày cuối thì tự đi làm lại nên không cần nhớ tắt. */
export function TimeOff({ id, awayFrom, awayUntil }: Props) {
  const { t } = useTranslation();
  const locale = useLocale();
  const [isOpen, setIsOpen] = useState(false);
  const setAway = useSetAway(id);
  const day = (value: string) => formatDay(value, locale);
  const save = (from: string | null, until: string | null) =>
    setAway.mutate(
      { from, until },
      {
        onSuccess: () => {
          setIsOpen(false);
          if (!until) toast.success(t('away.cleared'));
          else if (from) toast.success(t('away.savedBetween', { from: day(from), to: day(until) }));
          else toast.success(t('away.saved', { day: day(until) }));
        },
        onError: () => toast.error(t('staff.changeError')),
      },
    );
  const label = () => {
    if (!awayUntil) return t('away.set');
    return awayFrom
      ? t('away.between', { from: day(awayFrom), to: day(awayUntil) })
      : t('away.until', { day: day(awayUntil) });
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button variant="secondary" className="h-auto text-start whitespace-normal">
            <Palmtree aria-hidden className="size-5 shrink-0" />
            {label()}
          </Button>
        </PopoverTrigger>
        <PopoverContent aria-label={t('away.title')}>
          <TimeOffForm
            awayFrom={awayFrom}
            awayUntil={awayUntil}
            isSaving={setAway.isPending}
            // Từ hôm nay thì nghỉ ngay, không chờ máy chủ sang ngày mới theo giờ Mỹ.
            onSave={(from, until) => save(from > localDay(0) ? from : null, until)}
          />
        </PopoverContent>
      </Popover>
      {awayUntil ? (
        <Button variant="ghost" loading={setAway.isPending} onClick={() => save(null, null)}>
          {t(awayFrom ? 'away.cancel' : 'away.back')}
        </Button>
      ) : null}
    </div>
  );
}

/** Phần báo nghỉ của chính mình, trên trang hồ sơ. Tải hay lỗi thì form hồ sơ ngay trên đã báo. */
export function OwnTimeOff() {
  const { t } = useTranslation();
  const { data: profile } = useAgentProfile();
  if (!profile) return null;
  return (
    <SettingsSection id="time-off" title={t('away.title')}>
      <p className="text-text-muted">{t('away.hint')}</p>
      <TimeOff awayFrom={profile.awayFrom} awayUntil={profile.awayUntil} />
    </SettingsSection>
  );
}
