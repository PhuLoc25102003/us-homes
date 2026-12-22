'use client';

import {
  createLeadSchema,
  isoDay,
  MAX_TOUR_DAYS,
  TOUR_PARTS,
  type CreateLeadInput,
} from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useBotCheck } from '@/components/common/bot-check';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useCreateLead } from '../hooks';
import { ChoicePills } from './choice-pills';

/** Ngày theo lịch của khách: buổi tối ở Mỹ thì UTC đã sang ngày hôm sau. */
const localDay = (offset: number) => {
  const now = new Date();
  return isoDay(offset, new Date(now.getTime() - now.getTimezoneOffset() * 60_000));
};

/** Ô không bắt buộc mà để trống là không có, không phải số điện thoại sai. */
const orUndefined = (value?: string) => value || undefined;

type FieldName = 'name' | 'email' | 'phone' | 'message' | 'tourDate';

/**
 * TCPA: lưu nguyên văn câu người dùng đã tick làm bằng chứng đồng ý. Câu này lấy từ i18n,
 * nên bản gửi đi luôn khớp với bản đang hiển thị.
 */
export function ContactAgentForm({ listingId }: { listingId: string }) {
  const { t } = useTranslation();
  const id = useId();
  const create = useCreateLead();
  const consentText = t('lead.consentText');

  const form = useForm({
    resolver: zodResolver(createLeadSchema),
    defaultValues: {
      listingId,
      name: '',
      email: '',
      message: '',
      contactConsent: false,
    },
  });
  const { errors, isDirty, isSubmitting } = form.formState;
  const tourPart = useWatch({ control: form.control, name: 'tourPart' });
  const { botCheck, withBotToken } = useBotCheck(isDirty);

  const onSubmit = form.handleSubmit(async (values) => {
    const input: CreateLeadInput = {
      ...values,
      consentText: values.contactConsent ? consentText : undefined,
    };
    try {
      await withBotToken((turnstileToken) => create.mutateAsync({ ...input, turnstileToken }));
    } catch {
      /* hiển thị qua create.error */
    }
  });

  if (create.isSuccess) {
    return (
      <p role="status" className="rounded-lg border border-border bg-primary-soft p-4 text-primary">
        {t('lead.success')}
      </p>
    );
  }

  /** Bật thì chọn sẵn sáng mai, để khách chỉ sửa khi cần. */
  const toggleTour = (isOn: boolean) => {
    form.setValue('tourDate', isOn ? localDay(1) : undefined, { shouldDirty: true });
    form.setValue('tourPart', isOn ? 'morning' : undefined);
    form.clearErrors('tourDate');
  };

  const field = (name: FieldName) => ({
    id: `${id}-${name}`,
    invalid: Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${id}-${name}-error` : undefined,
    ...form.register(name, name === 'phone' ? { setValueAs: orUndefined } : undefined),
  });
  const error = (name: FieldName | 'contactConsent') => (
    <FieldError id={`${id}-${name}-error`}>
      {errors[name] ? t(`lead.errors.${name}`) : null}
    </FieldError>
  );

  const serverMessage = create.isRateLimited
    ? t('lead.tooMany')
    : create.isError
      ? t('lead.error')
      : null;

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4"
    >
      <h2 className="text-h3 font-semibold">{t('lead.title')}</h2>
      <Field>
        <FieldLabel htmlFor={`${id}-name`}>{t('lead.name')}</FieldLabel>
        <Input autoComplete="name" {...field('name')} />
        {error('name')}
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-email`}>{t('lead.email')}</FieldLabel>
        <Input type="email" autoComplete="email" {...field('email')} />
        {error('email')}
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-phone`}>{t('lead.phone')}</FieldLabel>
        <Input type="tel" autoComplete="tel" {...field('phone')} />
        {error('phone')}
      </Field>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 shrink-0"
          checked={tourPart !== undefined}
          onChange={(event) => toggleTour(event.target.checked)}
        />
        <span className="font-medium">{t('tour.want')}</span>
      </label>
      {tourPart ? (
        <div className="flex flex-col gap-3 border-l-2 border-border-strong pl-4">
          <Field>
            <FieldLabel htmlFor={`${id}-tourDate`}>{t('tour.day')}</FieldLabel>
            <Input
              type="date"
              min={localDay(1)}
              max={localDay(MAX_TOUR_DAYS)}
              {...field('tourDate')}
            />
            {error('tourDate')}
          </Field>
          <ChoicePills
            name={`${id}-tourPart`}
            legend={t('tour.time')}
            options={TOUR_PARTS.map((value) => ({ value, label: t(`tour.parts.${value}`) }))}
            value={tourPart}
            onChange={(value) => form.setValue('tourPart', value ?? undefined)}
          />
          <p className="text-small text-text-muted">{t('tour.hint')}</p>
        </div>
      ) : null}
      <Field>
        <FieldLabel htmlFor={`${id}-message`}>{t('lead.message')}</FieldLabel>
        <Textarea rows={3} {...field('message')} />
        {error('message')}
      </Field>
      <label className="flex items-start gap-3 text-small">
        <input
          type="checkbox"
          className="mt-0.5 size-5 shrink-0"
          {...form.register('contactConsent')}
        />
        <span>{consentText}</span>
      </label>
      {error('contactConsent')}
      <FieldError>{serverMessage}</FieldError>
      <div className="flex flex-col">
        {botCheck}
        <Button type="submit" loading={isSubmitting}>
          {t('lead.submit')}
        </Button>
      </div>
    </form>
  );
}
