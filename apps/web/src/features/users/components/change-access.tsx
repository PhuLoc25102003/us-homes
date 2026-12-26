'use client';

import type { UpdateUserAccessInput, UserDetail } from '@homes/shared';
import { useId, useState } from 'react';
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
import { Select } from '@/components/ui/select';
import { useBrokerages, useUpdateUserAccess } from '../hooks';

/** Không có ADMIN: vai trò đó chỉ cấp trong database. */
const ROLES = ['BUYER', 'AGENT', 'BROKER_ADMIN'] as const;

function AccessForm({ user, onDone }: { user: UserDetail; onDone: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const [role, setRole] = useState<UpdateUserAccessInput['role']>(
    ROLES.find((item) => item === user.role) ?? 'BUYER',
  );
  const [picked, setPicked] = useState(user.brokerageId);
  const [transferToId, setTransferToId] = useState('');
  const brokerages = useBrokerages();
  const update = useUpdateUserAccess(user.id);
  const brokerageId = role === 'BUYER' ? null : (picked ?? brokerages.data?.[0]?.id ?? null);
  const isLeaving = user.brokerageId !== null && brokerageId !== user.brokerageId;
  const hasWork = user.homeCount > 0 || user.clientCount > 0;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        update.mutate(
          { role, brokerageId, transferToId: (isLeaving && transferToId) || null },
          {
            onSuccess: () => {
              toast.success(t('users.accessDone', { name: user.name }));
              onDone();
            },
          },
        );
      }}
      className="mt-5 flex flex-col gap-4"
    >
      <div className="grid gap-4 sm:auto-cols-fr sm:grid-flow-col">
        <Field>
          <FieldLabel htmlFor={`${id}-role`}>{t('users.role')}</FieldLabel>
          <Select
            id={`${id}-role`}
            value={role}
            onValueChange={setRole}
            options={ROLES.map((value) => ({ value, label: t(`staff.roles.${value}`) }))}
          />
        </Field>
        {role !== 'BUYER' && brokerages.data ? (
          <Field>
            <FieldLabel htmlFor={`${id}-brokerage`}>{t('users.brokerage')}</FieldLabel>
            <Select
              id={`${id}-brokerage`}
              required
              searchable
              value={brokerageId ?? ''}
              onValueChange={setPicked}
              options={brokerages.data.map((item) => ({ value: item.id, label: item.name }))}
            />
          </Field>
        ) : null}
      </div>
      {isLeaving && hasWork ? (
        <Field>
          <FieldLabel htmlFor={`${id}-heir`}>{t('staff.transferTo')}</FieldLabel>
          <Select
            id={`${id}-heir`}
            searchable
            value={transferToId}
            onValueChange={setTransferToId}
            options={[
              { value: '', label: t('users.nobody') },
              ...user.coworkers.map((person) => ({ value: person.id, label: person.name })),
            ]}
          />
        </Field>
      ) : null}
      {isLeaving ? (
        <p className="rounded-md bg-warning-soft p-4 text-small text-warning">
          {t('users.leaving', { brokerage: user.brokerageName ?? '' })}
        </p>
      ) : null}
      <FieldError>
        {update.isError
          ? t(update.isUnverified ? 'users.unverifiedError' : 'staff.changeError')
          : brokerages.isError
            ? t('errors.hint')
            : null}
      </FieldError>
      <div className="flex flex-wrap justify-end gap-2 max-sm:*:flex-auto">
        <DialogClose asChild>
          <Button variant="secondary">{t('staff.cancel')}</Button>
        </DialogClose>
        <Button
          type="submit"
          loading={update.isPending}
          disabled={role !== 'BUYER' && !brokerageId}
        >
          {t('users.saveAccess')}
        </Button>
      </div>
    </form>
  );
}

/** Đổi vai trò và công ty của một tài khoản. */
export function ChangeAccess({ user }: { user: UserDetail }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>{t('users.changeAccess')}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="font-display text-h1 font-light break-words">
          {t('users.accessTitle', { name: user.name })}
        </DialogTitle>
        <DialogDescription className="mt-2 text-text-muted">
          {t('users.accessHint')}
        </DialogDescription>
        <AccessForm user={user} onDone={() => setIsOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
