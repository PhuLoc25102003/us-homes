'use client';

import { updateBrokerageSchema, type OwnBrokerage } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FRAME } from '@/components/common/message-list';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { AccountError } from '@/components/common/account-error';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useBrokerage, useSaveBrokerage } from '../hooks';

const FIELDS = ['name', 'licenseNumber', 'licenseState'] as const;

function Form({ brokerage }: { brokerage: OwnBrokerage }) {
  const { t } = useTranslation();
  const id = useId();
  const save = useSaveBrokerage();
  const form = useForm({
    resolver: zodResolver(updateBrokerageSchema),
    values: {
      name: brokerage.name,
      licenseNumber: brokerage.licenseNumber ?? '',
      licenseState: brokerage.licenseState ?? '',
      autoAssign: brokerage.autoAssign,
    },
    resetOptions: { keepDirtyValues: true },
  });
  const { errors } = form.formState;
  return (
    <form
      noValidate
      className={cn(FRAME, 'flex max-w-xl flex-col gap-5 p-4 sm:p-6')}
      onSubmit={form.handleSubmit((values) =>
        save.mutate(values, { onSuccess: () => toast.success(t('brokerage.saved')) }),
      )}
    >
      {FIELDS.map((name) => (
        <Field key={name}>
          <FieldLabel htmlFor={`${id}-${name}`}>{t(`brokerage.${name}`)}</FieldLabel>
          <Input
            id={`${id}-${name}`}
            autoComplete={name === 'name' ? 'organization' : 'off'}
            maxLength={name === 'licenseState' ? 2 : undefined}
            invalid={Boolean(errors[name])}
            aria-describedby={errors[name] ? `${id}-${name}-error` : undefined}
            {...form.register(name)}
          />
          <FieldError id={`${id}-${name}-error`}>
            {errors[name] ? t(`brokerage.errors.${name}`) : null}
          </FieldError>
        </Field>
      ))}
      <div>
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            className="size-5 shrink-0"
            aria-describedby={`${id}-auto-hint`}
            {...form.register('autoAssign')}
          />
          <span>{t('brokerage.autoAssign')}</span>
        </label>
        <p id={`${id}-auto-hint`} className="ms-8 text-small text-text-muted">
          {t('brokerage.autoAssignHint')}
        </p>
      </div>
      <FieldError>{save.isError ? t('brokerage.saveFailed') : null}</FieldError>
      <Button type="submit" className="self-start" loading={save.isPending}>
        {t('manage.save')}
      </Button>
    </form>
  );
}

/** Quản lý sửa tên và giấy phép công ty, là dòng ở cuối mọi trang. */
export function BrokerageForm() {
  const { t } = useTranslation();
  const brokerage = useBrokerage();
  if (brokerage.isPending) {
    return (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-72 max-w-xl" />
      </LoadingState>
    );
  }
  // Tải lại lỗi mà đã có dữ liệu thì giữ form, để không mất chữ đang gõ.
  if (!brokerage.data) {
    return <AccountError error={brokerage.error} onRetry={() => void brokerage.refetch()} />;
  }
  return <Form brokerage={brokerage.data} />;
}
