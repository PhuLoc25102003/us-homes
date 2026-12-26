'use client';

import { MAX_AWAY_DAYS, type AwayPlan } from '@homes/shared';
import { CalendarClock, Palmtree, UserRoundCheck } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppLink } from '@/components/common/app-link';
import { SettingsPanel, SettingsSection } from '@/components/common/settings-section';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { formatDay } from '@/lib/format-day';
import { routes } from '@/lib/routes';
import { usePersonLabel } from '@/lib/use-assignees';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { localDay } from '@/lib/utils';
import { useAgentProfile, useCoverChoices, useSetAway } from '../hooks';

interface Props {
  /** Trống là chính mình. */
  id?: string;
  plan: AwayPlan;
}

interface FormProps extends Props {
  isSaving: boolean;
  onSave: (from: string, until: string, coverId: string | null) => void;
}

/** Nằm trong hộp chỉ dựng khi mở, nên lần mở nào cũng bắt đầu từ kỳ nghỉ đang lưu. */
function TimeOffForm({ id: staffId, plan, isSaving, onSave }: FormProps) {
  const { t } = useTranslation();
  const id = useId();
  const { people, isSuccess } = useCoverChoices(staffId);
  const labelOf = usePersonLabel();
  const today = localDay(0);
  const [from, setFrom] = useState(plan.awayFrom ?? today);
  const [until, setUntil] = useState(plan.awayUntil ?? '');
  const [coverId, setCoverId] = useState(plan.cover?.id ?? '');
  const isListed = people.some((person) => person.id === coverId);
  // Người đã chọn có thể vừa bị khoá. Danh sách chưa tải xong thì giữ họ, không lặng lẽ bỏ.
  const kept = isSuccess || isListed ? null : plan.cover;
  const chosenId = isListed || kept ? coverId : '';
  const max = localDay(MAX_AWAY_DAYS);
  const firstEnd = from > today ? from : today;
  const [isTried, setIsTried] = useState(false);
  const isFromWrong = from < today || from > max;
  const isUntilWrong = until < firstEnd || until > max;
  return (
    <form
      noValidate
      className="mt-6 grid gap-4 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (isFromWrong || isUntilWrong) {
          setIsTried(true);
          document.getElementById(`${id}-${isFromWrong ? 'from' : 'until'}`)?.focus();
          return;
        }
        onSave(from, until, chosenId || null);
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
          invalid={isTried && isFromWrong}
          aria-describedby={isTried && isFromWrong ? `${id}-from-error` : undefined}
          onChange={(event) => setFrom(event.target.value)}
        />
        <FieldError id={`${id}-from-error`}>
          {isTried && isFromWrong ? t('away.errors.from') : null}
        </FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-until`}>{t('away.lastDay')}</FieldLabel>
        <Input
          id={`${id}-until`}
          type="date"
          required
          min={firstEnd}
          max={max}
          value={until}
          invalid={isTried && isUntilWrong}
          aria-describedby={isTried && isUntilWrong ? `${id}-until-error` : undefined}
          onChange={(event) => setUntil(event.target.value)}
        />
        <FieldError id={`${id}-until-error`}>
          {isTried && isUntilWrong ? t('away.errors.until') : null}
        </FieldError>
      </Field>
      <Field className="sm:col-span-2">
        <FieldLabel htmlFor={`${id}-cover`}>{t('away.cover')}</FieldLabel>
        <Select
          id={`${id}-cover`}
          searchable
          value={chosenId}
          onValueChange={setCoverId}
          options={[
            { value: '', label: t('assign.nobody') },
            ...(kept ? [{ value: kept.id, label: kept.name }] : []),
            ...people.map((person) => ({ value: person.id, label: labelOf(person) })),
          ]}
        />
        <p className="text-small text-text-muted">{t('away.coverHint')}</p>
      </Field>
      <Button type="submit" loading={isSaving} className="sm:col-span-2 sm:justify-self-end">
        {t('away.save')}
      </Button>
    </form>
  );
}

/** Đặt hoặc bỏ kỳ nghỉ, một ngày hay nhiều ngày. Hết ngày cuối thì tự đi làm lại nên không cần nhớ tắt. */
export function TimeOff({ id, plan }: Props) {
  const { awayFrom, awayUntil } = plan;
  const { t } = useTranslation();
  const locale = useLocale();
  const [isOpen, setIsOpen] = useState(false);
  const setAway = useSetAway(id);
  const day = (value: string) => formatDay(value, locale);
  const save = (from: string | null, until: string | null, coverId: string | null) =>
    setAway.mutate(
      { from, until, coverId },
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
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          <Button variant="secondary" className="h-auto text-start whitespace-normal">
            <Palmtree aria-hidden className="size-5 shrink-0" />
            {label()}
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogTitle className="font-display text-h1 font-light">{t('away.title')}</DialogTitle>
          <DialogDescription className="mt-2 text-text-muted">
            {t('away.formHint')}
          </DialogDescription>
          <TimeOffForm
            id={id}
            plan={plan}
            isSaving={setAway.isPending}
            // Từ hôm nay thì nghỉ ngay, không chờ máy chủ sang ngày mới theo giờ Mỹ.
            onSave={(from, until, coverId) =>
              save(from > localDay(0) ? from : null, until, coverId)
            }
          />
        </DialogContent>
      </Dialog>
      {awayUntil ? (
        <Button variant="ghost" loading={setAway.isPending} onClick={() => save(null, null, null)}>
          {t(awayFrom ? 'away.cancel' : 'away.back')}
        </Button>
      ) : null}
    </div>
  );
}

/** Ai trực thay và việc nào đã hẹn trúng kỳ nghỉ. Không có kỳ nghỉ thì không hiện gì. */
export function TimeOffPlan({ id, plan: { cover, awayWork } }: Props) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  if (!awayWork) return null;
  const { visits, callBacks } = awayWork;
  return (
    <ul className="flex flex-col gap-2 text-small">
      <li className="flex items-start gap-2">
        <UserRoundCheck aria-hidden className="size-5 shrink-0 text-text-muted" />
        {cover ? t('away.coveredBy', { name: cover.name }) : t('away.noCover')}
      </li>
      {visits + callBacks > 0 ? (
        <li className="flex items-start gap-2">
          <CalendarClock aria-hidden className="size-5 shrink-0 text-warning" />
          <span className="flex flex-col">
            {visits > 0 ? (
              <AppLink
                href={toPath(routes.calendarVisits(id))}
                className="-my-3 inline-flex min-h-11 items-center underline underline-offset-4"
              >
                {t('away.visits', { count: visits })}
              </AppLink>
            ) : null}
            {callBacks > 0 ? <span>{t('away.callBacks', { count: callBacks })}</span> : null}
          </span>
        </li>
      ) : null}
    </ul>
  );
}

/** Phần báo nghỉ của chính mình, trên trang hồ sơ. Tải hay lỗi thì form hồ sơ ngay trên đã báo. */
export function OwnTimeOff() {
  const { t } = useTranslation();
  const locale = useLocale();
  const { data: profile } = useAgentProfile();
  if (!profile) return null;
  return (
    <SettingsPanel>
      <SettingsSection
        id="time-off"
        title={t('away.title')}
        hint={t('away.hint')}
        action={<TimeOff plan={profile} />}
      >
        {profile.covering.map(({ id, name, awayUntil }) => (
          <p key={id}>{t('away.coveringUntil', { name, day: formatDay(awayUntil, locale) })}</p>
        ))}
        <TimeOffPlan plan={profile} />
      </SettingsSection>
    </SettingsPanel>
  );
}
