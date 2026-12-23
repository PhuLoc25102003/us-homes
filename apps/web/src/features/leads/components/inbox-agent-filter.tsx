'use client';

import { parseAsString, useQueryState } from 'nuqs';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '@/components/ui/select';
import { useAssigneeOptions } from '@/lib/use-assignees';
import { cn } from '@/lib/utils';

/** Quản lý lọc hộp thư theo người phụ trách. Server tải danh sách, vì mỗi lần đọc đều ghi nhật ký. */
export function InboxAgentFilter() {
  const { t } = useTranslation();
  const id = useId();
  const [agent, setAgent] = useQueryState('agent', parseAsString.withOptions({ shallow: false }));
  return (
    <div className="sm:ml-auto">
      <label htmlFor={id} className="sr-only">
        {t('assign.label')}
      </label>
      <Select
        id={id}
        shape="pill"
        searchable
        value={agent ?? ''}
        options={useAssigneeOptions()}
        onValueChange={(value) => void setAgent(value || null)}
        className={cn('max-w-52', agent && 'border-primary bg-primary-soft hover:bg-primary-soft')}
      />
    </div>
  );
}
