'use client';

import { LEAD_STATUSES, type InboxCounts } from '@homes/shared';
import { parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { useAssigneeOptions } from '@/lib/use-assignees';
import { cn } from '@/lib/utils';
import { NewCount } from './new-count';

const FILTERS = {
  status: parseAsStringLiteral(LEAD_STATUSES),
  due: parseAsStringLiteral(['today']),
  agent: parseAsString,
  /** Tin đang mở: danh sách đổi thì mở lại tin đầu. */
  message: parseAsString,
};
const ON = 'border-primary bg-primary-soft hover:bg-primary-soft';

interface Props {
  dueOf: Extract<keyof InboxCounts, 'dueLeads' | 'dueSellerRequests'>;
  /** Quản lý lọc được theo người phụ trách. */
  canAssign: boolean;
}

/**
 * Lọc hộp thư, chia đôi mỗi hàng để thẳng với cột danh sách bên dưới. Server tải danh sách, vì mỗi lần
 * đọc đều ghi nhật ký.
 */
export function InboxFilters({ dueOf, canAssign }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const [{ status, due }, setFilters] = useQueryStates(FILTERS, { shallow: false });
  return (
    <div className="grid grid-cols-2 gap-2">
      <label htmlFor={id} className="sr-only">
        {t('inbox.filter')}
      </label>
      <Select
        id={id}
        shape="pill"
        value={status ?? ''}
        options={[
          { value: '', label: t('inbox.back') },
          ...LEAD_STATUSES.map((value) => ({ value, label: t(`inbox.status.${value}`) })),
        ]}
        onValueChange={(value) =>
          void setFilters({
            status: LEAD_STATUSES.find((item) => item === value) ?? null,
            due: null,
            message: null,
          })
        }
        className={cn('w-full px-3 text-small', status && ON)}
      />
      <Button
        variant="secondary"
        aria-pressed={due !== null}
        className={cn('min-w-0 px-3 text-small', due && ON)}
        onClick={() => void setFilters({ due: due ? null : 'today', status: null, message: null })}
      >
        <span className="truncate">{t('inbox.due')}</span>
        <NewCount of={dueOf} />
      </Button>
      {canAssign ? <InboxAgentFilter className="col-span-2" /> : null}
    </div>
  );
}

/** Chỉ khách của một người trong công ty. */
export function InboxAgentFilter({ className }: { className?: string }) {
  const { t } = useTranslation();
  const id = useId();
  const [{ agent }, setFilters] = useQueryStates(FILTERS, { shallow: false });
  return (
    <div className={className}>
      <label htmlFor={id} className="sr-only">
        {t('assign.label')}
      </label>
      <Select
        id={id}
        shape="pill"
        searchable
        value={agent ?? ''}
        options={useAssigneeOptions()}
        onValueChange={(value) => void setFilters({ agent: value || null, message: null })}
        className={cn('w-full', agent && ON)}
      />
    </div>
  );
}
