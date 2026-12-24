'use client';

import type { AssignedAgent } from '@homes/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Field, FieldLabel } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { useAssignees, usePersonLabel } from '@/lib/use-assignees';
import type { useFollowUp } from '@/lib/use-follow-up';

interface Props {
  /** Tên khách hoặc địa chỉ, để người dùng trình đọc màn hình biết đang giao tin nào. */
  about: string;
  agent: AssignedAgent;
  assign: ReturnType<typeof useFollowUp<{ agent: AssignedAgent }>>;
  /** Trả về cho cả công ty được. */
  canClear?: boolean;
}

/** Quản lý chọn người phụ trách một tin. Lưu ngay khi chọn. */
export function AssignAgent({ about, agent, assign, canClear = false }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const people = useAssignees().data ?? [];
  const labelOf = usePersonLabel();
  // Người đang phụ trách có thể vừa bị khoá nên không còn trong danh sách.
  const listed = agent && !people.some((person) => person.id === agent.id) ? [agent] : [];
  const onPick = (agentId: string) => {
    const next = people.find((person) => person.id === agentId);
    if (agentId === (agent?.id ?? '')) return;
    assign.mutate(
      { next: { agent: next ? { id: next.id, name: next.name } : null }, previous: { agent } },
      {
        onSuccess: () =>
          toast.success(
            next ? t('assign.done', { about, name: next.name }) : t('assign.cleared', { about }),
          ),
        onError: () => toast.error(t('assign.failed')),
      },
    );
  };
  return (
    <Field className="max-w-full self-start sm:flex-row sm:items-center sm:gap-3">
      <FieldLabel htmlFor={id}>
        <span aria-hidden>{t('assign.label')}</span>
        <span className="sr-only">{t('assign.labelOf', { about })}</span>
      </FieldLabel>
      <Select
        id={id}
        shape="pill"
        searchable
        className="max-w-full"
        value={agent?.id ?? ''}
        onValueChange={onPick}
        options={[
          ...(canClear || !agent ? [{ value: '', label: t('assign.nobody') }] : []),
          ...listed.map(({ id: value, name }) => ({ value, label: name })),
          ...people.map((person) => ({ value: person.id, label: labelOf(person) })),
        ]}
      />
    </Field>
  );
}
