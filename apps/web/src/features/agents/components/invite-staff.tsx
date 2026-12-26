'use client';

import { createStaffInviteSchema, staffRoleSchema, type StaffRole } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserPlus } from 'lucide-react';
import { useId, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useInviteStaff } from '../hooks';

const formSchema = createStaffInviteSchema.omit({ locale: true });

function InviteForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const invite = useInviteStaff();
  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: { email: '', role: 'AGENT' as StaffRole },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    invite.mutate(values, {
      onSuccess: () => {
        toast.success(t('staff.inviteSent', { email: values.email }));
        onDone();
      },
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="mt-6 flex flex-col gap-5">
      <div className="grid gap-5 sm:grid-cols-[3fr_2fr]">
        <Field>
          <FieldLabel htmlFor={`${id}-email`}>{t('staff.inviteEmail')}</FieldLabel>
          <Input
            id={`${id}-email`}
            type="email"
            autoComplete="off"
            required
            invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? `${id}-email-error` : undefined}
            {...form.register('email')}
          />
          <FieldError id={`${id}-email-error`}>
            {errors.email ? t('signup.errors.email') : null}
          </FieldError>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-role`}>{t('staff.inviteRole')}</FieldLabel>
          <Controller
            control={form.control}
            name="role"
            render={({ field: { onChange, ...field } }) => (
              <>
                <Select
                  {...field}
                  id={`${id}-role`}
                  onValueChange={onChange}
                  options={staffRoleSchema.options.map((value) => ({
                    value,
                    label: t(`staff.roles.${value}`),
                  }))}
                />
                <p className="text-small text-text-muted">{t(`staff.roleHints.${field.value}`)}</p>
              </>
            )}
          />
        </Field>
      </div>
      <FieldError>{invite.errorKey ? t(invite.errorKey) : null}</FieldError>
      <div className="flex flex-wrap justify-end gap-2 max-sm:*:flex-auto">
        <DialogClose asChild>
          <Button variant="secondary">{t('staff.cancel')}</Button>
        </DialogClose>
        <Button type="submit" loading={invite.isPending}>
          {t('staff.inviteSend')}
        </Button>
      </div>
    </form>
  );
}

export function InviteStaff() {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button className="self-start">
          <UserPlus aria-hidden className="size-5" />
          {t('staff.invite')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogTitle className="font-display text-h1 font-light">{t('staff.invite')}</DialogTitle>
        <DialogDescription className="mt-2 text-text-muted">
          {t('staff.inviteHint')}
        </DialogDescription>
        <InviteForm onDone={() => setIsOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
