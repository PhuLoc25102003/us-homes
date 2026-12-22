'use client';

import { createLeadSchema, type CreateLeadInput } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { HttpError } from '@/lib/api/http-error';
import { useCreateLead } from '../hooks';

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
      phone: '',
      message: '',
      contactConsent: false,
    },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    const input: CreateLeadInput = {
      ...values,
      phone: values.phone || undefined,
      consentText: values.contactConsent ? consentText : undefined,
    };
    try {
      await create.mutateAsync(input);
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

  const field = (name: 'name' | 'email' | 'phone' | 'message') => ({
    id: `${id}-${name}`,
    invalid: Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${id}-${name}-error` : undefined,
    ...form.register(name),
  });
  const error = (name: 'name' | 'email' | 'phone' | 'message' | 'contactConsent') =>
    errors[name] ? (
      <p id={`${id}-${name}-error`} role="alert" className="text-small text-danger">
        {errors[name]?.message}
      </p>
    ) : null;

  const serverMessage =
    create.error instanceof HttpError && create.error.status === 429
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
      <label className="flex flex-col gap-1 text-small font-medium" htmlFor={`${id}-name`}>
        {t('lead.name')}
        <Input autoComplete="name" {...field('name')} />
        {error('name')}
      </label>
      <label className="flex flex-col gap-1 text-small font-medium" htmlFor={`${id}-email`}>
        {t('lead.email')}
        <Input type="email" autoComplete="email" {...field('email')} />
        {error('email')}
      </label>
      <label className="flex flex-col gap-1 text-small font-medium" htmlFor={`${id}-phone`}>
        {t('lead.phone')}
        <Input type="tel" autoComplete="tel" {...field('phone')} />
        {error('phone')}
      </label>
      <label className="flex flex-col gap-1 text-small font-medium" htmlFor={`${id}-message`}>
        {t('lead.message')}
        <textarea
          rows={3}
          className="min-h-11 w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-body text-text"
          {...form.register('message')}
          id={`${id}-message`}
        />
      </label>
      <label className="flex items-start gap-3 text-small">
        <input
          type="checkbox"
          className="mt-0.5 size-5 shrink-0"
          {...form.register('contactConsent')}
        />
        <span>{consentText}</span>
      </label>
      {error('contactConsent')}
      {serverMessage ? (
        <p role="alert" className="text-small text-danger">
          {serverMessage}
        </p>
      ) : null}
      <Button type="submit" loading={create.isPending}>
        {t('lead.submit')}
      </Button>
    </form>
  );
}
