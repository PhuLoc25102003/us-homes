'use client';

import {
  LISTING_STATUSES,
  type BulkListingsInput,
  type ListingStatus,
  type ManagedListing,
} from '@homes/shared';
import { Tag, Trash2, UserRound, X } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useAssignees } from '@/lib/use-assignees';
import { useBulkListings } from '../hooks';
import { AgentPicker } from './agent-picker';

/** Màn hẹp: số nhà và nút bỏ chọn ở hàng trên, các việc làm được chia đều hàng dưới. */
const ACTION = 'px-3 max-sm:order-1 max-sm:flex-auto max-sm:px-1';

type Change =
  | { action: 'status'; status: ListingStatus }
  | { action: 'agent'; agentId: string }
  | { action: 'remove' };

interface Props {
  homes: ManagedListing[];
  /** Chỉ quản lý đổi được người phụ trách. */
  canAssign: boolean;
  onClear: () => void;
}

/** Việc làm được với các nhà đang chọn. Đứng dưới đáy màn hình để chọn tới đâu cũng thấy. */
export function BulkBar({ homes, canAssign, onClear }: Props) {
  const { t } = useTranslation();
  const count = homes.length;
  const bulk = useBulkListings();
  const run = (change: Change, done: string) => {
    const input: BulkListingsInput = { ...change, ids: homes.map((home) => home.id) };
    bulk.mutate(input, {
      onSuccess: () => {
        toast.success(done);
        onClear();
      },
    });
  };
  const failed = bulk.isError ? t('bulk.failed') : null;
  return (
    <div
      role="region"
      aria-label={t('bulk.label')}
      className="sticky bottom-[var(--above-bottom-nav,1rem)] z-5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-border-strong bg-surface p-2 ps-4 shadow-md"
    >
      <p role="status" className="me-auto font-medium max-sm:basis-3/4">
        {t('bulk.selected', { count })}
      </p>
      <BulkMenu label={t('manage.status')} icon={<Tag aria-hidden className="size-5" />}>
        <StatusForm
          count={count}
          isPending={bulk.isPending}
          error={failed}
          onSave={(status) =>
            run(
              { action: 'status', status },
              t('bulk.statusDone', { count, status: t(`listing.status.${status}`) }),
            )
          }
        />
      </BulkMenu>
      {canAssign ? (
        <BulkMenu label={t('assign.homeAgent')} icon={<UserRound aria-hidden className="size-5" />}>
          <AgentForm
            count={count}
            isPending={bulk.isPending}
            error={failed}
            onSave={(agentId, name) =>
              run({ action: 'agent', agentId }, t('bulk.agentDone', { count, name }))
            }
          />
        </BulkMenu>
      ) : null}
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="ghost" className={cn(ACTION, 'text-danger')}>
            <Trash2 aria-hidden className="size-5" />
            {t('manage.remove')}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogTitle>{t('bulk.removeTitle', { count })}</AlertDialogTitle>
          <AlertDialogDescription>{t('manage.removeHint')}</AlertDialogDescription>
          <FieldError>{failed}</FieldError>
          <div className="flex flex-wrap justify-end gap-2 max-sm:*:flex-auto">
            <AlertDialogCancel asChild>
              <Button variant="secondary">{t('bulk.keep')}</Button>
            </AlertDialogCancel>
            <Button
              variant="danger"
              loading={bulk.isPending}
              onClick={() => run({ action: 'remove' }, t('bulk.removeDone', { count }))}
            >
              {t('manage.remove')}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
      <Button variant="ghost" size="icon" aria-label={t('bulk.clear')} onClick={onClear}>
        <X aria-hidden className="size-5" />
      </Button>
    </div>
  );
}

function BulkMenu({
  label,
  icon,
  children,
}: {
  label: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" className={ACTION}>
          {icon}
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={label} align="end">
        {children}
      </PopoverContent>
    </Popover>
  );
}

interface FormProps<Args extends unknown[]> {
  count: number;
  isPending: boolean;
  error: string | null;
  onSave: (...args: Args) => void;
}

function StatusForm({ count, isPending, error, onSave }: FormProps<[ListingStatus]>) {
  const { t } = useTranslation();
  const id = useId();
  const [status, setStatus] = useState<ListingStatus | ''>('');
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (status) onSave(status);
      }}
    >
      <Field>
        <FieldLabel htmlFor={id}>{t('bulk.newStatus')}</FieldLabel>
        <Select
          id={id}
          value={status}
          onValueChange={setStatus}
          options={[
            ...(status ? [] : [{ value: '' as const, label: t('bulk.chooseStatus') }]),
            ...LISTING_STATUSES.map((value) => ({ value, label: t(`listing.status.${value}`) })),
          ]}
        />
      </Field>
      <FieldError>{error}</FieldError>
      <Button type="submit" disabled={!status} loading={isPending}>
        {t('bulk.apply', { count })}
      </Button>
    </form>
  );
}

function AgentForm({ count, isPending, error, onSave }: FormProps<[string, string]>) {
  const { t } = useTranslation();
  const id = useId();
  const people = useAssignees().data ?? [];
  const [agentId, setAgentId] = useState('');
  const agent = people.find((person) => person.id === agentId);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (agent) onSave(agent.id, agent.name);
      }}
    >
      <AgentPicker id={id} people={people} value={agentId} onChange={setAgentId} />
      <p className="text-small text-text-muted">{t('assign.homeHint')}</p>
      <FieldError>{error}</FieldError>
      <Button type="submit" disabled={!agent} loading={isPending}>
        {t('bulk.apply', { count })}
      </Button>
    </form>
  );
}
