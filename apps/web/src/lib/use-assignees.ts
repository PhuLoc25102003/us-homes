'use client';

import { NOBODY, type Away } from '@homes/shared';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { assigneesOptions } from './api/assignees';
import { browserApi } from './api/client';
import { formatDay } from './format-day';
import { useLocale } from './use-locale';

export const useAssignees = ({ enabled = true } = {}) =>
  useQuery({ ...assigneesOptions(browserApi), enabled });

/** Tên trong ô chọn người, kèm kỳ nghỉ đang diễn ra hoặc sắp tới. */
export function usePersonLabel() {
  const { t } = useTranslation();
  const locale = useLocale();
  return ({ name, awayFrom, awayUntil }: Away & { name: string }) => {
    if (!awayUntil) return name;
    const to = formatDay(awayUntil, locale);
    return awayFrom
      ? t('away.nameBetween', { name, from: formatDay(awayFrom, locale), to })
      : t('away.nameUntil', { name, day: to });
  };
}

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
