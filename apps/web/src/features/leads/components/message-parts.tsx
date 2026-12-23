'use client';

import type { Lead } from '@homes/shared';
import { CalendarDays } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { formatDay } from '@/lib/format-day';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';

/** Nhà mà tin nhắn hỏi về. Nhà đã gỡ thì không còn trang để mở. */
export function MessageHome({ listing }: Pick<Lead, 'listing'>) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const address = `${listing.addressLine}, ${listing.city}, ${listing.state}`;
  return listing.isRemoved ? (
    <p className="text-small text-text-muted">{t('inbox.removedHome', { address })}</p>
  ) : (
    <AppLink
      href={toPath(routes.listing(listing))}
      className="inline-flex min-h-11 items-center self-start text-small underline"
    >
      {address}
    </AppLink>
  );
}

/** Buổi muốn đến xem nhà. `isMine`: người xem chính là người hẹn. */
export function MessageTour({
  tourDate,
  tourPart,
  isMine = false,
}: Pick<Lead, 'tourDate' | 'tourPart'> & { isMine?: boolean }) {
  const { t, i18n } = useTranslation();
  if (!tourDate || !tourPart) return null;
  return (
    <p className="flex items-center gap-2 font-medium">
      <CalendarDays aria-hidden className="size-5 shrink-0 text-primary" />
      {t(isMine ? 'sent.tour' : 'inbox.tour', {
        day: formatDay(tourDate, i18n.language),
        part: t(`tour.parts.${tourPart}`).toLowerCase(),
      })}
    </p>
  );
}
