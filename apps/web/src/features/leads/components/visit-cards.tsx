'use client';

import type { ThreadLead } from '@homes/shared';
import { useState, type ReactNode } from 'react';
import { MessageTour } from './message-parts';

type Visit = Pick<ThreadLead, 'id' | 'listing' | 'tourDate' | 'tourPart' | 'tour'>;
const DAY_MS = 86_400_000;

/** Các buổi xem nhà đã chốt giờ, sớm nhất trước. Qua một ngày thì thôi, chỉ còn trong thông tin khách. */
export function VisitCards<T extends Visit>({
  leads,
  isMine = false,
  answer,
}: {
  leads: T[];
  /** Người xem chính là khách. */
  isMine?: boolean;
  /** Nút đồng ý hay xin giờ khác, phía khách. */
  answer?: (lead: T) => ReactNode;
}) {
  const [openedAt] = useState(() => Date.now());
  return leads
    .filter(({ tour }) => tour && Date.parse(tour.startsAt) > openedAt - DAY_MS)
    .sort((a, b) => (a.tour?.startsAt ?? '').localeCompare(b.tour?.startsAt ?? ''))
    .map((lead) => (
      <li
        key={`visit-${lead.id}`}
        className="mt-4 flex w-full max-w-lg flex-col gap-3 self-center rounded-xl border border-border-strong p-4"
      >
        <MessageTour {...lead} isMine={isMine} />
        <p className="text-small break-words text-text-muted">
          {`${lead.listing.addressLine}, ${lead.listing.city}, ${lead.listing.state}`}
        </p>
        {answer?.(lead)}
      </li>
    ));
}
