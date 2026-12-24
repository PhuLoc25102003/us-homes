'use client';

import { addClientSchema } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserPlus } from 'lucide-react';
import { useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { DebouncedInput } from '@/components/common/debounced-input';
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
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAddClient, useClientHomes } from '../hooks';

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
    resolver: zodResolver(addClientSchema),
    defaultValues: { listingId: '', name: '', note: '' },
  });
  const { errors } = form.formState;
  const listingId = useWatch({ control: form.control, name: 'listingId' });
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
      <div className="flex min-w-0 flex-col gap-4">
        {CONTACT.map(({ name, type }) => (
          <Field key={name}>
            <FieldLabel htmlFor={`${id}-${name}`}>{t(`client.${name}`)}</FieldLabel>
            <Input
              id={`${id}-${name}`}
              type={type}
              autoComplete="off"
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
        <FieldError>{add.isError ? t('client.failed') : null}</FieldError>
        <Button type="submit" loading={add.isPending}>
          {t('client.add')}
        </Button>
      </div>
    </form>
  );
}

interface HomeFieldProps {
  value: string;
  onChange: (listingId: string) => void;
  error: string | null;
}

/** Gõ địa chỉ rồi chọn trong năm nhà khớp nhất: công ty có vài nghìn nhà vẫn nhanh như vài nhà. */
function HomeField({ value, onChange, error }: HomeFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useState('');
  const homes = useClientHomes(text);
  return (
    <fieldset
      className="flex min-w-0 flex-col gap-2"
      aria-describedby={error ? `${id}-error` : undefined}
    >
      <legend className="mb-1 text-small font-medium">{t('client.home')}</legend>
      <label htmlFor={id} className="sr-only">
        {t('client.homeSearch')}
      </label>
      <DebouncedInput
        id={id}
        type="search"
        placeholder={t('client.homeSearch')}
        value={text}
        onCommit={(next) => {
          setText(next);
          // Nhà đã chọn có thể không còn trong danh sách mới.
          if (next !== text) onChange('');
        }}
      />
      {homes.isPending ? <Skeleton className="h-28" /> : null}
      {homes.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-small">
          {t('client.homesFailed')}
          <Button variant="secondary" onClick={() => void homes.refetch()}>
            {t('states.retry')}
          </Button>
        </div>
      ) : null}
      {homes.data?.length === 0 ? (
        <p role="status" className="text-small text-text-muted">
          {t('client.homesEmpty')}
        </p>
      ) : null}
      <div className="flex flex-col empty:hidden" aria-busy={homes.isPlaceholderData || undefined}>
        {homes.data?.map((home) => (
          <label
            key={home.id}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 py-2 hover:bg-surface-muted has-checked:bg-primary-soft has-checked:font-medium"
          >
            <input
              type="radio"
              name={`${id}-home`}
              className="size-5 shrink-0"
              checked={home.id === value}
              onChange={() => onChange(home.id)}
            />
            <span className="min-w-0 break-words">
              {home.addressLine}, {home.city}, {home.state}
            </span>
          </label>
        ))}
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </fieldset>
  );
}
