'use client';

import { createCalendarNoteSchema } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useAddNote } from '../hooks';

const noteFormSchema = createCalendarNoteSchema.omit({ day: true });

/** Ghi việc riêng vào ngày đang xem. */
export function AddNote({ day }: { day: string }) {
  const { t } = useTranslation();
  const id = useId();
  const add = useAddNote();
  const form = useForm({
    resolver: zodResolver(noteFormSchema),
    defaultValues: { text: '', time: null },
  });
  const isEmpty = Boolean(form.formState.errors.text);
  return (
    <form
      noValidate
      className="flex flex-wrap items-end gap-3"
      onSubmit={form.handleSubmit((values) =>
        add.mutate({ ...values, day }, { onSuccess: () => form.reset() }),
      )}
    >
      <Field className="min-w-0 flex-1 basis-60">
        <FieldLabel htmlFor={`${id}-text`}>{t('calendar.noteLabel')}</FieldLabel>
        <Input
          id={`${id}-text`}
          maxLength={300}
          required
          invalid={isEmpty}
          aria-describedby={isEmpty ? `${id}-error` : undefined}
          {...form.register('text')}
        />
      </Field>
      <Field className="w-36">
        <FieldLabel htmlFor={`${id}-time`}>{t('calendar.noteTime')}</FieldLabel>
        <Input
          id={`${id}-time`}
          type="time"
          {...form.register('time', { setValueAs: (value: string | null) => value || null })}
        />
      </Field>
      <Button type="submit" variant="secondary" loading={add.isPending}>
        {t('calendar.addNote')}
      </Button>
      <FieldError id={`${id}-error`} className="w-full">
        {isEmpty ? t('calendar.noteEmpty') : add.isError ? t('calendar.addNoteFailed') : null}
      </FieldError>
    </form>
  );
}
