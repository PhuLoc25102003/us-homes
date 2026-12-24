'use client';

import { createSellerRequestSchema } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { useBotCheck } from '@/components/common/bot-check';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useCreateSellerRequest } from '../hooks';

type FieldName = 'address' | 'phone' | 'contactConsent';

/** Chỉ có đường gạch dưới, như ô tìm nhà ở đầu trang chủ. */
const UNDERLINED =
  'min-h-12 rounded-none border-0 border-b border-text bg-transparent px-0 text-h3 outline-none! focus-visible:border-b-2 focus-visible:border-primary';

/** Chủ nhà hỏi giá bán. TCPA: câu đồng ý gửi đi luôn là câu đang hiển thị, lưu làm bằng chứng. */
export function SellerRequestForm({
  children,
}: {
  /** Lời mời đăng nhập, đứng ngay trên nút gửi. */
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const id = useId();
  const create = useCreateSellerRequest();
  const consentText = t('sell.consentText');
  const form = useForm({
    resolver: zodResolver(createSellerRequestSchema),
    defaultValues: { address: '', phone: '', contactConsent: false, consentText },
  });
  const { errors, isDirty, isSubmitting } = form.formState;
  const { botCheck, withBotToken } = useBotCheck(isDirty);
  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await withBotToken((turnstileToken) => create.mutateAsync({ ...values, turnstileToken }));
    } catch {
      /* hiển thị qua create.isError */
    }
  });

  if (create.isSuccess) {
    return (
      <div role="status" className="flex flex-col items-start gap-4 rounded-xl bg-surface p-5">
        <p className="text-primary">{t('sell.success')}</p>
        {create.data?.isTracked ? (
          <Button asChild variant="secondary">
            <AppLink href={toPath(routes.sale(create.data.id))}>{t('mySale.follow')}</AppLink>
          </Button>
        ) : null}
      </div>
    );
  }

  // Mỗi trường một câu báo lỗi, vì mỗi trường chỉ có một cách sửa.
  const error = (name: FieldName) => (
    <FieldError id={`${id}-${name}-error`}>
      {errors[name] ? t(`sell.errors.${name}`) : null}
    </FieldError>
  );
  const describedBy = (name: FieldName) => (errors[name] ? `${id}-${name}-error` : undefined);
  const field = (name: 'address' | 'phone') => ({
    id: `${id}-${name}`,
    className: UNDERLINED,
    invalid: Boolean(errors[name]),
    'aria-describedby': describedBy(name),
    ...form.register(name),
  });
  const failure = create.isRateLimited ? t('sell.tooMany') : t('sell.error');

  return (
    // `method="post"`: bấm gửi trước khi JS tải xong cũng không đưa số điện thoại lên URL.
    <form method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <Field>
        <FieldLabel htmlFor={`${id}-address`}>{t('sell.address')}</FieldLabel>
        <Input autoComplete="address-line1" {...field('address')} />
        {error('address')}
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-phone`}>{t('sell.phone')}</FieldLabel>
        <Input type="tel" autoComplete="tel" {...field('phone')} />
        {error('phone')}
      </Field>
      <div className="flex flex-col gap-1">
        <label className="flex min-h-11 items-start gap-3 text-small">
          <input
            type="checkbox"
            className="mt-0.5 size-5 shrink-0"
            aria-invalid={errors.contactConsent ? true : undefined}
            aria-describedby={describedBy('contactConsent')}
            {...form.register('contactConsent')}
          />
          <span>{consentText}</span>
        </label>
        {error('contactConsent')}
      </div>
      <FieldError>{create.isError ? failure : null}</FieldError>
      {children}
      <div className="flex flex-col">
        {botCheck}
        <Button type="submit" loading={isSubmitting} className="px-8 sm:self-start">
          {t('sell.submit')}
        </Button>
      </div>
    </form>
  );
}
