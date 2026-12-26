'use client';

import type { Assignee } from '@homes/shared';
import { useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { usePersonLabel } from '@/lib/use-assignees';

interface Props {
  id: string;
  people: Assignee[];
  value: string;
  onChange: (agentId: string) => void;
  error?: string | null;
  ref?: Ref<HTMLButtonElement>;
}

/** Chọn người đứng tên nhà. Có nhiều công ty thì chọn công ty trước, để danh sách người không quá dài. */
export function AgentPicker({ id, people, value, onChange, error, ref }: Props) {
  const { t } = useTranslation();
  const labelOf = usePersonLabel();
  const [picked, setPicked] = useState<string | null>(null);
  const companies = new Map(people.map((person) => [person.brokerageId, person.brokerageName]));
  const agent = people.find((person) => person.id === value);
  const company =
    agent?.brokerageId ?? picked ?? (companies.size === 1 ? people[0]?.brokerageId : null) ?? '';

  return (
    <>
      {companies.size > 1 ? (
        <Field>
          <FieldLabel htmlFor={`${id}-company`}>{t('users.brokerage')}</FieldLabel>
          <Select
            id={`${id}-company`}
            searchable
            value={company}
            onValueChange={(next) => {
              setPicked(next);
              onChange('');
            }}
            options={[
              ...(company ? [] : [{ value: '', label: t('assign.chooseCompany') }]),
              ...[...companies].map(([companyId, label]) => ({ value: companyId, label })),
            ]}
          />
        </Field>
      ) : null}
      <Field>
        <FieldLabel htmlFor={`${id}-agent`}>{t('assign.homeAgent')}</FieldLabel>
        <Select
          id={`${id}-agent`}
          searchable
          ref={ref}
          value={value}
          required
          invalid={Boolean(error)}
          aria-describedby={error ? `${id}-agent-error` : undefined}
          onValueChange={onChange}
          options={[
            ...(agent ? [] : [{ value: '', label: t('assign.choose') }]),
            ...people
              .filter((person) => person.brokerageId === company)
              .map((person) => ({ value: person.id, label: labelOf(person) })),
          ]}
        />
        <FieldError id={`${id}-agent-error`}>{error}</FieldError>
      </Field>
    </>
  );
}
