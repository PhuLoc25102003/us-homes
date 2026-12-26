'use client';

import { acceptStaffInviteSchema, PASSWORD_MIN_LENGTH, type StaffInviteOffer } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useAcceptStaffInvite, useStaffInviteOffer } from '../hooks';
import { AuthBody } from './auth-body';
import { AuthHeading } from './auth-heading';
import { LegalNote } from './legal-note';

const accountSchema = acceptStaffInviteSchema.shape.account.unwrap();

interface FormProps {
  token: string;
  accept: ReturnType<typeof useAcceptStaffInvite>;
}

/** Người chưa có tài khoản. Email đã rõ từ lời mời nên không hỏi lại. */
function NewAccountForm({ token, accept }: FormProps) {
  const { t } = useTranslation();
  const id = useId();
  const form = useForm({
    resolver: zodResolver(accountSchema),
    defaultValues: { displayName: '', password: '' },
  });
  const { errors } = form.formState;
  return (
    <form
      method="post"
      onSubmit={form.handleSubmit((account) => accept.mutate({ token, account }))}
      noValidate
      className="flex flex-col gap-5"
    >
      <Field>
        <FieldLabel htmlFor={`${id}-name`}>{t('signup.name')}</FieldLabel>
        <Input
          shape="pill"
          id={`${id}-name`}
          autoComplete="name"
          required
          invalid={Boolean(errors.displayName)}
          aria-describedby={errors.displayName ? `${id}-name-error` : undefined}
          {...form.register('displayName')}
        />
        <FieldError id={`${id}-name-error`}>
          {errors.displayName ? t('signup.errors.displayName') : null}
        </FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-password`}>{t('login.password')}</FieldLabel>
        <PasswordInput
          shape="pill"
          id={`${id}-password`}
          autoComplete="new-password"
          required
          invalid={Boolean(errors.password)}
          aria-describedby={`${id}-password-hint`}
          {...form.register('password')}
        />
        {errors.password ? (
          <FieldError id={`${id}-password-hint`}>
            {t('signup.errors.password', { count: PASSWORD_MIN_LENGTH })}
          </FieldError>
        ) : (
          <p id={`${id}-password-hint`} className="text-small text-text-muted">
            {t('signup.passwordHint', { count: PASSWORD_MIN_LENGTH })}
          </p>
        )}
      </Field>
      <FieldError>{accept.errorKey ? t(accept.errorKey) : null}</FieldError>
      <Button type="submit" size="lg" loading={accept.isPending}>
        {t('join.create')}
      </Button>
      <LegalNote />
    </form>
  );
}

function Offer({ token, offer }: { token: string; offer: StaffInviteOffer }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const accept = useAcceptStaffInvite();
  const { brokerageName: brokerage, email, role, needsAccount } = offer;

  if (accept.isSuccess) {
    return (
      <>
        <AuthHeading title={t('join.doneTitle', { brokerage })} />
        <div role="status">
          <AuthBody intro={t('join.done', { email })}>{null}</AuthBody>
        </div>
        {/* Tải lại hẳn trang, để vai trò cũ không còn trong bộ nhớ. */}
        <Button
          size="lg"
          onClick={() =>
            window.location.assign(toPath(needsAccount ? routes.login : routes.manageHomes))
          }
        >
          {t(needsAccount ? 'login.submit' : 'join.open')}
        </Button>
      </>
    );
  }
  return (
    <>
      <AuthHeading title={t('join.title', { brokerage })} />
      <AuthBody intro={t(`join.intro.${role}`, { email })}>
        {needsAccount ? (
          <NewAccountForm token={token} accept={accept} />
        ) : (
          <div className="flex flex-col gap-3">
            <FieldError>{accept.errorKey ? t(accept.errorKey) : null}</FieldError>
            <Button size="lg" loading={accept.isPending} onClick={() => accept.mutate({ token })}>
              {t('join.accept')}
            </Button>
          </div>
        )}
      </AuthBody>
    </>
  );
}

/** Trang mở từ mail mời nhân viên. Phải bấm nút: phần mềm quét mail mở link thì không nhận lời hộ. */
export function JoinStaff({ token }: { token: string }) {
  const { t } = useTranslation();
  const offer = useStaffInviteOffer(token);
  if (offer.isPending) {
    return (
      <LoadingState label={t('join.loading')}>
        <Skeleton className="h-10" />
        <Skeleton className="h-40" />
      </LoadingState>
    );
  }
  if (offer.data) return <Offer token={token} offer={offer.data} />;
  const canRetry = offer.errorKey === 'join.failed' || offer.errorKey === 'login.tooMany';
  return (
    <>
      <AuthHeading title={t('join.errorTitle')} />
      <div role="alert">
        <AuthBody intro={t(offer.errorKey ?? 'join.failed')}>{null}</AuthBody>
      </div>
      {canRetry ? (
        <Button size="lg" loading={offer.isFetching} onClick={() => void offer.refetch()}>
          {t('states.retry')}
        </Button>
      ) : null}
    </>
  );
}
