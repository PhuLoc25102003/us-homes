'use client';

import { NOBODY } from '@homes/shared';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { assigneesOptions } from './api/assignees';
import { browserApi } from './api/client';

export const useAssignees = ({ enabled = true } = {}) =>
  useQuery({ ...assigneesOptions(browserApi), enabled });

/** Lựa chọn của ô lọc theo người phụ trách. Có nhiều công ty thì kèm tên công ty. */
export function useAssigneeOptions({ enabled = true } = {}) {
  const { t } = useTranslation();
  const people = useAssignees({ enabled }).data ?? [];
  const hasCompanies = new Set(people.map(({ brokerageId }) => brokerageId)).size > 1;
  return [
    { value: '', label: t('list.anyAgent') },
    { value: NOBODY, label: t('assign.nobody') },
    ...people.map(({ id, name, brokerageName }) => ({
      value: id,
      label: hasCompanies ? `${name} (${brokerageName})` : name,
    })),
  ];
}
