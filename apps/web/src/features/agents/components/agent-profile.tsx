'use client';

import {
  updateAgentProfileSchema,
  type AgentProfile as Profile,
  type UpdateAgentProfileInput,
} from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { SettingsSection } from '@/components/common/settings-section';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useAgentProfile, useSaveAgentProfile } from '../hooks';
import { ProfilePhoto } from './profile-photo';

function ProfileForm({ profile }: { profile: Profile }) {
  const { t } = useTranslation();
  const id = useId();
  const toPath = useLocalePath();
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
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    save.mutate(values, { onSuccess: () => toast.success(t('profile.saved')) }),
  );

  const control = (name: 'name' | 'licenseNumber' | 'bio') => ({
    id: `${id}-${name}`,
    invalid: Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${id}-${name}-error` : undefined,
    ...form.register(name),
  });
  const error = (name: 'name' | 'licenseNumber' | 'bio') => (
    <FieldError id={`${id}-${name}-error`}>
      {errors[name] ? t(`profile.errors.${name}`) : null}
    </FieldError>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <Field>
        <FieldLabel htmlFor={`${id}-name`}>{t('profile.name')}</FieldLabel>
        <Input autoComplete="name" {...control('name')} />
        {error('name')}
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-licenseNumber`}>{t('profile.licenseNumber')}</FieldLabel>
        <Input autoComplete="off" {...control('licenseNumber')} />
        {error('licenseNumber')}
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-bio`}>{t('profile.bio')}</FieldLabel>
        <Textarea rows={6} {...control('bio')} />
        {error('bio')}
      </Field>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-5 shrink-0" {...form.register('isPublished')} />
        <span>{t('profile.isPublished')}</span>
      </label>
      <FieldError>{save.isError ? t('profile.error') : null}</FieldError>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={save.isPending}>
          {t('profile.save')}
        </Button>
        {profile.isPublished ? (
          <Button asChild variant="ghost">
            <AppLink href={toPath(routes.agents)}>{t('profile.view')}</AppLink>
          </Button>
        ) : null}
      </div>
    </form>
  );
}

export function AgentProfile() {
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
  return (
    <>
      <ProfilePhoto profile={profile.data} />
      <SettingsSection id="profile-details" title={t('profile.detailsTitle')}>
        <ProfileForm profile={profile.data} />
      </SettingsSection>
    </>
  );
}
