'use client';

import { addClientSchema } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserPlus } from 'lucide-react';
import { useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { FormProblems, LONG_FORM } from '@/components/common/form-problems';
import { HomeField } from '@/components/common/home-field';
import { RequiredNote } from '@/components/common/required-note';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAddClient } from '../hooks';

/** Ô không bắt buộc mà để trống là không có. */
const orUndefined = (value?: string) => value || undefined;

const CONTACT = [
  { name: 'name', type: 'text' },
  { name: 'phone', type: 'tel' },
  { name: 'email', type: 'email' },
] as const;

/** Khách gọi điện hay tới văn phòng: nhập tay để không ai bị quên. */
export function AddClient() {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus aria-hidden className="size-5" />
          {t('client.add')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogTitle className="font-display text-h1 font-light">{t('client.add')}</DialogTitle>
        <DialogDescription className="mt-2 text-text-muted">{t('client.hint')}</DialogDescription>
        <ClientForm onAdded={() => setIsOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ClientForm({ onAdded }: { onAdded: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const add = useAddClient();
  const form = useForm({
    ...LONG_FORM,
    resolver: zodResolver(addClientSchema),
    defaultValues: { listingId: '', name: '', note: '' },
  });
  const { errors, submitCount } = form.formState;
  const [listingId, phone, email] = useWatch({
    control: form.control,
    name: ['listingId', 'phone', 'email'],
  });
  // Có số điện thoại hoặc email là đủ, nên có cái này thì cái kia thôi bắt buộc.
  const isRequired = { name: true, phone: !email, email: !phone };
  const problems = (['name', 'phone', 'email', 'listingId'] as const)
    .filter((name) => errors[name])
    .map((name) => ({
      id: `${id}-${name}`,
      label: t(name === 'listingId' ? 'client.home' : `client.${name}`),
    }));
  const onSubmit = form.handleSubmit((values) =>
    add.mutate(values, {
      onSuccess: () => {
        toast.success(t('client.added', { name: values.name }));
        onAdded();
      },
    }),
  );
  return (
    <form noValidate onSubmit={onSubmit} className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2">
      <RequiredNote className="sm:col-span-2" />
      <div className="flex min-w-0 flex-col gap-4">
        {CONTACT.map(({ name, type }) => (
          <Field key={name}>
            <FieldLabel htmlFor={`${id}-${name}`}>{t(`client.${name}`)}</FieldLabel>
            <Input
              id={`${id}-${name}`}
              type={type}
              autoComplete="off"
              required={isRequired[name]}
              invalid={Boolean(errors[name])}
              aria-describedby={errors[name] ? `${id}-${name}-error` : undefined}
              {...form.register(name, name === 'name' ? undefined : { setValueAs: orUndefined })}
            />
            <FieldError id={`${id}-${name}-error`}>
              {errors[name] ? t(`client.errors.${name}`) : null}
            </FieldError>
          </Field>
        ))}
      </div>
      <HomeField
        id={`${id}-listingId`}
        required
        label={t('client.home')}
        value={listingId}
        onChange={(next) =>
          form.setValue('listingId', next, { shouldValidate: form.formState.isSubmitted })
        }
        error={errors.listingId ? t('client.errors.home') : null}
      />
      <Field className="sm:col-span-2">
        <FieldLabel htmlFor={`${id}-note`}>{t('inbox.noteLabel')}</FieldLabel>
        <Textarea id={`${id}-note`} rows={3} maxLength={1000} {...form.register('note')} />
      </Field>
      <div className="flex flex-col gap-2 sm:col-span-2 sm:items-end">
        <FormProblems problems={problems} attempts={submitCount} />
        <FieldError>{add.isError ? t('client.failed') : null}</FieldError>
        <Button type="submit" loading={add.isPending}>
          {t('client.add')}
        </Button>
      </div>
    </form>
  );
}
