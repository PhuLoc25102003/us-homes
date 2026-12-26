'use client';

import {
  MAX_BIO_LENGTH,
  updateAgentProfileSchema,
  type AgentProfile as Profile,
  type UpdateAgentProfileInput,
} from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AccountError } from '@/components/common/account-error';
import { LeaveGuard } from '@/components/common/leave-guard';
import { AsideSplit } from '@/components/common/profile-split';
import { RequiredNote } from '@/components/common/required-note';
import { SettingsPanel, SettingsSection } from '@/components/common/settings-section';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAgentProfile, useSaveAgentProfile } from '../hooks';
import { ProfilePhoto } from './profile-photo';
import { ProfilePreview } from './profile-preview';

/** Bên trái sửa, bên phải là trang mà khách sẽ thấy, đổi theo từng chữ đang gõ. */
function ProfileEditor({ profile, children }: { profile: Profile; children: ReactNode }) {
  const { t } = useTranslation();
  const id = useId();
  const save = useSaveAgentProfile();
  const form = useForm<UpdateAgentProfileInput>({
    resolver: zodResolver(updateAgentProfileSchema),
    values: {
      name: profile.name,
      licenseNumber: profile.licenseNumber ?? '',
      bio: profile.bio,
      isPublished: profile.isPublished,
    },
    resetOptions: { keepDirtyValues: true },
  });
  const { errors, isDirty } = form.formState;
  const [name, licenseNumber, bio, isPublished] = useWatch({
    control: form.control,
    name: ['name', 'licenseNumber', 'bio', 'isPublished'],
  });

  const onSubmit = form.handleSubmit((values) =>
    save.mutate(values, {
      onSuccess: () => {
        form.reset(values);
        toast.success(t('profile.saved'));
      },
    }),
  );

  const control = (field: 'name' | 'licenseNumber' | 'bio') => ({
    id: `${id}-${field}`,
    invalid: Boolean(errors[field]),
    'aria-describedby': errors[field] ? `${id}-${field}-error` : undefined,
    ...form.register(field),
  });
  const error = (field: 'name' | 'licenseNumber' | 'bio') => (
    <FieldError id={`${id}-${field}-error`}>
      {errors[field] ? t(`profile.errors.${field}`) : null}
    </FieldError>
  );

  return (
    <AsideSplit
      aside={
        <ProfilePreview
          profile={profile}
          draft={{ name, licenseNumber, bio }}
          onFill={(field) => form.setFocus(field)}
        />
      }
    >
      <SettingsPanel>
        <ProfilePhoto profile={profile} />
        <SettingsSection id="profile-details" title={t('profile.detailsTitle')}>
          <LeaveGuard isDirty={isDirty} />
          <form onSubmit={onSubmit} noValidate className="grid gap-5 sm:grid-cols-2">
            <RequiredNote className="sm:col-span-2" />
            <Field>
              <FieldLabel htmlFor={`${id}-name`}>{t('profile.name')}</FieldLabel>
              <Input required autoComplete="name" {...control('name')} />
              {error('name')}
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-licenseNumber`}>{t('profile.licenseNumber')}</FieldLabel>
              <Input required={isPublished} autoComplete="off" {...control('licenseNumber')} />
              {error('licenseNumber')}
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor={`${id}-bio`}>{t('profile.bio')}</FieldLabel>
              <Textarea rows={7} {...control('bio')} />
              {error('bio')}
              <p className="text-small text-text-muted tabular-nums">
                {t('profile.bioLength', { used: bio.length, max: MAX_BIO_LENGTH })}
              </p>
            </Field>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg bg-surface-muted px-4 py-3 sm:col-span-2">
              <input
                type="checkbox"
                className="size-5 shrink-0"
                {...form.register('isPublished')}
              />
              <span>{t('profile.isPublished')}</span>
            </label>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:col-span-2">
              <Button type="submit" loading={save.isPending}>
                {t('profile.save')}
              </Button>
              {isDirty ? (
                <p className="text-small text-text-muted">{t('profile.unsaved')}</p>
              ) : null}
              <FieldError>{save.isError ? t('profile.error') : null}</FieldError>
            </div>
          </form>
        </SettingsSection>
      </SettingsPanel>
      {children}
    </AsideSplit>
  );
}

/** `children` nằm dưới form, cùng cột. */
export function AgentProfile({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const profile = useAgentProfile();
  if (profile.isPending) {
    return (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-72" />
      </LoadingState>
    );
  }
  // Tải lại lỗi mà đã có dữ liệu thì giữ form, để không mất chữ đang gõ.
  if (!profile.data) {
    return <AccountError error={profile.error} onRetry={() => void profile.refetch()} />;
  }
  return <ProfileEditor profile={profile.data}>{children}</ProfileEditor>;
}
