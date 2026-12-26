'use client';

import {
  MAX_SET_TOUR_DAYS,
  setTourSchema,
  suggestTimeZone,
  TIME_ZONES,
  type Lead,
} from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarClock } from 'lucide-react';
import { useId, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { LinkDialog } from '@/components/common/link-dialog';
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
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { localDay, tokenUrl } from '@/lib/utils';
import { useSetTour } from '../hooks';

const START = { morning: '10:00', afternoon: '14:00', evening: '17:30' };

interface Sent {
  link: string;
  emailed: boolean;
}

/** Agent chọn giờ, web gửi mail và đưa link để tự nhắn cho khách. */
export function SetTour({ lead }: { lead: Lead }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [sent, setSent] = useState<Sent | null>(null);
  const { name, email, tour } = lead;
  return (
    <>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          <Button
            variant="secondary"
            aria-label={t(tour ? 'visitTime.changeWith' : 'visitTime.setWith', { name })}
          >
            <CalendarClock aria-hidden className="size-5" />
            {t(tour ? 'visitTime.change' : 'visitTime.set')}
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogTitle className="font-display text-h1 font-light break-words">
            {t('visitTime.setWith', { name })}
          </DialogTitle>
          <DialogDescription className="mt-2 text-text-muted">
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

/** Ngoài giờ này thì nhắc xem lại, vẫn cho đặt. */
const USUAL = { from: '08:00', to: '20:00' };

function TourForm({ lead, onSaved }: { lead: Lead; onSaved: (sent: Sent) => void }) {
  const { t } = useTranslation();
  const id = useId();
  const toPath = useLocalePath();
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
  const field = (name: 'date' | 'time') => ({
    id: `${id}-${name}`,
    type: name,
    required: true,
    invalid: Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${id}-${name}-error` : undefined,
    ...form.register(name),
  });
  return (
    <form noValidate onSubmit={onSubmit} className="mt-6 grid grid-cols-2 gap-4">
      {(['date', 'time'] as const).map((name) => (
        <Field key={name} className="max-sm:col-span-2">
          <FieldLabel htmlFor={`${id}-${name}`}>{t(`visitTime.${name}`)}</FieldLabel>
          <Input
            {...field(name)}
            {...(name === 'date' ? { min: localDay(0), max: localDay(MAX_SET_TOUR_DAYS) } : {})}
          />
          <FieldError id={`${id}-${name}-error`}>
            {errors[name] ? t(`visitTime.errors.${name}`) : null}
          </FieldError>
        </Field>
      ))}
      <Field className="col-span-2">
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
      <div role="status" className="col-span-2 empty:hidden">
        {isUnusual ? (
          <p className="rounded-md bg-warning-soft px-4 py-3 text-small text-warning">
            {t('visitTime.unusual')}
          </p>
        ) : null}
      </div>
      <div className="col-span-2 flex flex-col gap-2 sm:items-end">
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
