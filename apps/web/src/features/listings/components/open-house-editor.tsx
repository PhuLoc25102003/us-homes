'use client';

import {
  createOpenHouseSchema,
  MAX_OPEN_HOUSE_DAYS,
  suggestTimeZone,
  TIME_ZONES,
  type OpenHouse,
} from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Trash2 } from 'lucide-react';
import { useId } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { AccountError } from '@/components/common/account-error';
import { FRAME } from '@/components/common/frame';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { localDay } from '@/lib/utils';
import { useAddOpenHouse, useOpenHouses, useRemoveOpenHouse } from '../hooks';
import { OpenHouseTime } from './open-house-time';

const TIMES = [
  { name: 'date', type: 'date' },
  { name: 'startTime', type: 'time' },
  { name: 'endTime', type: 'time' },
] as const;

function AddOpenHouse({ listingId, state }: { listingId: string; state: string }) {
  const { t } = useTranslation();
  const id = useId();
  const add = useAddOpenHouse(listingId);
  const form = useForm({
    resolver: zodResolver(createOpenHouseSchema),
    defaultValues: {
      date: '',
      startTime: '13:00',
      endTime: '15:00',
      timeZone: suggestTimeZone(state),
    },
  });
  const { errors } = form.formState;
  const onSubmit = form.handleSubmit((values) =>
    add.mutate(values, {
      onSuccess: () => {
        toast.success(t('openHouse.added'));
        form.resetField('date');
      },
    }),
  );
  return (
    <form noValidate onSubmit={onSubmit} className="grid grid-cols-2 gap-4 @xl:grid-cols-3">
      {TIMES.map(({ name, type }) => (
        <Field key={name} className={type === 'date' ? 'col-span-2 @xl:col-span-1' : undefined}>
          <FieldLabel htmlFor={`${id}-${name}`}>{t(`openHouse.${name}`)}</FieldLabel>
          <Input
            id={`${id}-${name}`}
            type={type}
            {...(type === 'date' ? { min: localDay(0), max: localDay(MAX_OPEN_HOUSE_DAYS) } : {})}
            required
            invalid={Boolean(errors[name])}
            aria-describedby={errors[name] ? `${id}-${name}-error` : undefined}
            {...form.register(name)}
          />
          <FieldError id={`${id}-${name}-error`}>
            {errors[name] ? t(`openHouse.errors.${name}`) : null}
          </FieldError>
        </Field>
      ))}
      <Field className="col-span-2 @xl:col-span-3">
        <FieldLabel htmlFor={`${id}-timeZone`}>{t('openHouse.timeZone')}</FieldLabel>
        <Controller
          control={form.control}
          name="timeZone"
          render={({ field }) => (
            <Select
              id={`${id}-timeZone`}
              ref={field.ref}
              value={field.value}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              options={TIME_ZONES.map((zone) => ({
                value: zone,
                label: t(`openHouse.zones.${zone}`),
              }))}
            />
          )}
        />
      </Field>
      <div className="flex flex-col col-span-2 items-start gap-2 @xl:col-span-3">
        <FieldError>{add.problem ? t(`openHouse.errors.${add.problem}`) : null}</FieldError>
        <Button type="submit" variant="secondary" loading={add.isPending}>
          {t('openHouse.add')}
        </Button>
      </div>
    </form>
  );
}

function OpenHouseRow({ listingId, openHouse }: { listingId: string; openHouse: OpenHouse }) {
  const { t } = useTranslation();
  const id = useId();
  const remove = useRemoveOpenHouse(listingId);
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 border-b border-border py-2">
      <span id={id} className="font-medium">
        <OpenHouseTime openHouse={openHouse} />
      </span>
      <Button
        id={`${id}-remove`}
        variant="ghost"
        aria-labelledby={`${id}-remove ${id}`}
        loading={remove.isPending}
        className="text-text-muted hover:text-danger"
        onClick={() =>
          remove.mutate(openHouse.id, {
            onSuccess: () => toast.success(t('openHouse.removed')),
            onError: () => toast.error(t('openHouse.errors.remove')),
          })
        }
      >
        <Trash2 aria-hidden className="size-5" />
        {t('openHouse.remove')}
      </Button>
    </li>
  );
}

/** Lịch mở cửa của một căn nhà. Mỗi thay đổi được lưu ngay, như ảnh. */
export function OpenHouseEditor({ listingId, state }: { listingId: string; state: string }) {
  const { t } = useTranslation();
  const query = useOpenHouses(listingId);

  let list;
  if (query.isPending) {
    list = (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-12" />
      </LoadingState>
    );
  } else if (!query.data) {
    list = <AccountError error={query.error} onRetry={() => void query.refetch()} />;
  } else if (query.data.length === 0) {
    list = <p className="text-text-muted">{t('openHouse.empty')}</p>;
  } else {
    list = (
      <ul className="border-t border-border">
        {query.data.map((openHouse) => (
          <OpenHouseRow key={openHouse.id} listingId={listingId} openHouse={openHouse} />
        ))}
      </ul>
    );
  }
  return (
    <section
      id="open-houses"
      aria-labelledby="open-house-editor-title"
      className={cn(FRAME, '@container flex scroll-mt-24 flex-col gap-4 p-4 sm:p-6')}
    >
      <h2 id="open-house-editor-title" className="text-h3 font-semibold">
        {t('openHouse.title')}
      </h2>
      {list}
      <AddOpenHouse listingId={listingId} state={state} />
    </section>
  );
}
