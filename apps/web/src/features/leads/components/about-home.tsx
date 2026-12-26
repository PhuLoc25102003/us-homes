'use client';

import type { AskedHome } from '@homes/shared';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '@/components/ui/select';

interface Lead {
  id: string;
  listing: Pick<AskedHome, 'addressLine' | 'city'>;
}

/** Lời sắp viết nói về căn nào. Mặc định là căn vừa được nhắc tới (`latestId`). */
export function useAboutHome<T extends Lead>(leads: T[], latestId: string | undefined) {
  const [pickedId, setPickedId] = useState<string | null>(null);
  const lead =
    leads.find(({ id }) => id === pickedId) ?? leads.find(({ id }) => id === latestId) ?? leads[0];
  if (!lead) throw new Error('A conversation always has a lead');
  return { leads, lead, onPick: setPickedId };
}

/** Chỉ hiện khi cuộc trò chuyện nói về nhiều căn. */
export function AboutHome({ leads, lead, onPick }: ReturnType<typeof useAboutHome<Lead>>) {
  const { t } = useTranslation();
  const id = useId();
  if (leads.length < 2) return null;
  return (
    <div className="mb-1 flex items-center gap-2 border-b border-border ps-2.5">
      <label htmlFor={id} className="shrink-0 text-small text-text-muted">
        {t('reply.about')}
      </label>
      <Select
        id={id}
        shape="pill"
        className="min-w-0 border-0 bg-transparent px-2 text-small"
        value={lead.id}
        options={leads.map(({ id: value, listing }) => ({
          value,
          label: `${listing.addressLine}, ${listing.city}`,
        }))}
        onValueChange={onPick}
      />
    </div>
  );
}
