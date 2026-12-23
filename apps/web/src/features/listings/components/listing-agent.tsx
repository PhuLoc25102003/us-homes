'use client';

import type { ManagedListingDetail } from '@homes/shared';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { FRAME } from '@/components/common/message-list';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useAssignees } from '@/lib/use-assignees';
import { useAssignListing } from '../hooks';
import { AgentPicker } from './agent-picker';

type Props = Pick<ManagedListingDetail, 'id' | 'brokerageId' | 'assignedAgent'>;

/** Đổi người đứng tên nhà. Tách khỏi form vì là một việc riêng, có dòng lịch sử riêng. */
export function ListingAgent({ id: listingId, brokerageId, assignedAgent }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const [picked, setPicked] = useState<string | null>(null);
  const assignees = useAssignees();
  const assign = useAssignListing(listingId);
  const people = (assignees.data ?? []).filter(
    (person) => !brokerageId || person.brokerageId === brokerageId,
  );
  const current = people.find((person) => person.id === assignedAgent?.id);
  const next = people.find((person) => person.id === (picked ?? current?.id));

  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn(FRAME, '@container flex flex-col gap-4 p-4 sm:p-6')}
    >
      <h2 id={`${id}-title`} className="text-h3 font-semibold">
        {t('assign.homeTitle')}
      </h2>
      {current ? (
        <p className="max-w-[65ch] text-text-muted">{t('assign.homeHint')}</p>
      ) : (
        <p className="max-w-[65ch] rounded-md bg-warning-soft p-4 text-warning">
          {brokerageId
            ? assignedAgent
              ? t('assign.homeInactive', { name: assignedAgent.name })
              : t('assign.homeNobody')
            : t('assign.homeNoCompany')}
        </p>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!next || next === current) return;
          assign.mutate(next.id, {
            onSuccess: () => {
              setPicked(null);
              toast.success(t('assign.homeDone', { name: next.name }));
            },
            onError: () => toast.error(t('assign.failed')),
          });
        }}
        className="grid gap-4 @sm:grid-cols-2 @sm:items-end @xl:grid-cols-3"
      >
        <AgentPicker
          id={id}
          people={people}
          value={picked ?? current?.id ?? ''}
          onChange={setPicked}
        />
        <Button
          type="submit"
          variant="secondary"
          loading={assign.isPending}
          disabled={!next || next === current}
          className="justify-self-start"
        >
          {t('assign.homeSave')}
        </Button>
      </form>
    </section>
  );
}
