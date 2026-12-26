'use client';

import {
  MAX_SET_TOUR_DAYS,
  setTourSchema,
  suggestTimeZone,
  TIME_ZONES,
  type ThreadLead,
} from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarClock } from 'lucide-react';
import { useId, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ChoicePills } from '@/components/common/choice-pills';
import { ComposerTool } from '@/components/common/composer-tool';
import { LinkDialog } from '@/components/common/link-dialog';
import { ScrollRow } from '@/components/common/scroll-row';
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
import { formatDay, formatTime, formatWeekday } from '@/lib/format-day';
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { localDay, tokenUrl } from '@/lib/utils';
import { useSetTour } from '../hooks';

const START = { morning: '10:00', afternoon: '14:00', evening: '17:30' };

interface Sent {
  link: string;
  emailed: boolean;
}

/** Agent chọn giờ, web gửi mail và đưa link để tự nhắn cho khách. */
export function SetTour({ lead, name }: { lead: ThreadLead; name: string }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [sent, setSent] = useState<Sent | null>(null);
  const { email, tour, tourDate, listing } = lead;
  return (
    <>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          {/* Khách đã xin xem nhà mà chưa có giờ: việc đang chờ agent. */}
          <ComposerTool
            icon={CalendarClock}
            name={t(tour ? 'visitTime.changeWith' : 'visitTime.setWith', { name })}
            short={t('reply.tool.visit')}
            isSuggested={Boolean(tourDate) && !tour}
          />
        </DialogTrigger>
        <DialogContent>
          <DialogTitle className="font-display text-h1 font-light break-words">
            {t('visitTime.setWith', { name })}
          </DialogTitle>
          <DialogDescription className="mt-2 text-text-muted">
            <span className="block font-medium text-text">
              {`${listing.addressLine}, ${listing.city}`}
            </span>
            {t('visitTime.hint')}
          </DialogDescription>
          <TourForm
            lead={lead}
            onSaved={(next) => {
              setIsOpen(false);
              setSent(next);
            }}
          />
        </DialogContent>
      </Dialog>
      <LinkDialog
        isOpen={sent !== null}
        onOpenChange={() => setSent(null)}
        link={sent?.link ?? ''}
        title={t('visitTime.linkTitle')}
        hint={
          sent?.emailed && email
            ? t('visitTime.emailed', { email })
            : t('visitTime.notEmailed', { name })
        }
        label={t('visitTime.linkLabel')}
        shareTitle={t('myVisit.title')}
      />
    </>
  );
}

/** Vài giờ hay dùng, để chốt bằng một lần bấm. */
const TIMES = ['09:00', '10:00', '11:30', '13:00', '14:00', '15:30', '17:30'];
const STRIP_DAYS = 14;

/** Hai tuần tới, mỗi ngày một nút. Vuốt ngang khi không đủ chỗ. */
function DayStrip({
  name,
  value,
  onChange,
}: {
  name: string;
  value: string;
  onChange: (day: string) => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-semibold">{t('visitTime.date')}</legend>
      <ScrollRow
        frameClassName="rounded-lg"
        edgeClassName="from-surface"
        className="gap-2 rounded-lg"
      >
        {Array.from({ length: STRIP_DAYS }, (_, offset) => localDay(offset)).map((day) => {
          const [weekday, date] = formatWeekday(day, locale);
          return (
            <label
              key={day}
              className="relative flex min-h-16 min-w-16 cursor-pointer flex-col items-center justify-center rounded-lg border border-border-strong px-2 outline-offset-1 outline-focus transition-colors hover:bg-surface-muted has-checked:border-primary has-checked:bg-primary has-checked:text-primary-fg has-focus-visible:outline-3"
            >
              <input
                type="radio"
                name={name}
                className="sr-only"
                aria-label={formatDay(day, locale)}
                checked={day === value}
                onChange={() => onChange(day)}
              />
              <span aria-hidden className="text-tiny">
                {weekday}
              </span>
              <span aria-hidden className="font-semibold whitespace-nowrap">
                {date}
              </span>
            </label>
          );
        })}
      </ScrollRow>
    </fieldset>
  );
}

/** Ngoài giờ này thì nhắc xem lại, vẫn cho đặt. */
const USUAL = { from: '08:00', to: '20:00' };

function TourForm({ lead, onSaved }: { lead: ThreadLead; onSaved: (sent: Sent) => void }) {
  const { t } = useTranslation();
  const id = useId();
  const toPath = useLocalePath();
  const locale = useLocale();
  const setTour = useSetTour(lead.id);
  const { tourDate, tourPart, listing } = lead;
  const form = useForm({
    resolver: zodResolver(setTourSchema),
    defaultValues: {
      date: tourDate && tourDate >= localDay(0) ? tourDate : localDay(1),
      time: START[tourPart ?? 'morning'],
      timeZone: suggestTimeZone(listing.state),
    },
  });
  const { errors } = form.formState;
  const time = useWatch({ control: form.control, name: 'time' });
  const isUnusual = Boolean(time) && (time < USUAL.from || time > USUAL.to);
  const onSubmit = form.handleSubmit((values) =>
    setTour.mutate(values, {
      onSuccess: ({ token, emailed }) =>
        onSaved({ link: tokenUrl(toPath(routes.visit), token), emailed }),
    }),
  );
  const date = useWatch({ control: form.control, name: 'date' });
  const pick = (name: 'date' | 'time', value: string) =>
    form.setValue(name, value, { shouldDirty: true, shouldValidate: true });
  /** Ngày xa hơn, hoặc giờ lẻ: nhập tay. Ô này và hàng nút ở trên luôn cùng một giá trị. */
  const other = (name: 'date' | 'time') => (
    <Field>
      <FieldLabel htmlFor={`${id}-${name}`}>
        {t(name === 'date' ? 'visitTime.otherDay' : 'visitTime.otherTime')}
      </FieldLabel>
      <Input
        id={`${id}-${name}`}
        type={name}
        required
        invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `${id}-${name}-error` : undefined}
        {...(name === 'date' ? { min: localDay(0), max: localDay(MAX_SET_TOUR_DAYS) } : {})}
        {...form.register(name)}
      />
      <FieldError id={`${id}-${name}-error`}>
        {errors[name] ? t(`visitTime.errors.${name}`) : null}
      </FieldError>
    </Field>
  );
  return (
    <form noValidate onSubmit={onSubmit} className="mt-6 flex flex-col gap-5">
      {tourDate && tourPart ? (
        <p className="rounded-lg bg-surface-muted px-4 py-3 text-small">
          {t('inbox.tour', {
            day: formatDay(tourDate, locale),
            part: t(`tour.parts.${tourPart}`).toLowerCase(),
          })}
        </p>
      ) : null}
      <DayStrip name={`${id}-day`} value={date} onChange={(value) => pick('date', value)} />
      <ChoicePills
        name={`${id}-clock`}
        legend={t('visitTime.time')}
        options={TIMES.map((value) => ({ value, label: formatTime(value, locale) }))}
        value={time}
        onChange={(value) => pick('time', value ?? '')}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {other('date')}
        {other('time')}
      </div>
      <Field>
        <FieldLabel htmlFor={`${id}-zone`}>{t('openHouse.timeZone')}</FieldLabel>
        <Controller
          control={form.control}
          name="timeZone"
          render={({ field: zone }) => (
            <Select
              id={`${id}-zone`}
              ref={zone.ref}
              value={zone.value}
              onValueChange={zone.onChange}
              onBlur={zone.onBlur}
              options={TIME_ZONES.map((value) => ({
                value,
                label: t(`openHouse.zones.${value}`),
              }))}
            />
          )}
        />
      </Field>
      <div role="status" className="empty:hidden">
        {isUnusual ? (
          <p className="rounded-md bg-warning-soft px-4 py-3 text-small text-warning">
            {t('visitTime.unusual')}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-2 sm:items-end">
        <FieldError>
          {setTour.isError
            ? t(setTour.isWrongTime ? 'visitTime.errors.date' : 'visitTime.errors.save')
            : null}
        </FieldError>
        <Button type="submit" loading={setTour.isPending}>
          {t('visitTime.save')}
        </Button>
      </div>
    </form>
  );
}
