'use client';

import type { Lead } from '@homes/shared';
import { CalendarDays, Mail, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { formatDay, formatVisit } from '@/lib/format-day';
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatUsPhone } from '@/lib/utils';

/** Viết mail hoặc gọi cho khách bằng ứng dụng của máy. */
export function ContactButtons({ email, phone }: Pick<Lead, 'email' | 'phone'>) {
  return (
    <>
      {email ? (
        <Button asChild variant="secondary" className="max-w-full">
          <a href={`mailto:${email}`}>
            <Mail aria-hidden className="size-5 shrink-0" />
            <span className="truncate">{email}</span>
          </a>
        </Button>
      ) : null}
      {phone ? (
        <Button asChild variant="secondary">
          <a href={`tel:${phone}`}>
            <Phone aria-hidden className="size-5" />
            <span dir="ltr">{formatUsPhone(phone)}</span>
          </a>
        </Button>
      ) : null}
    </>
  );
}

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

/** Giờ xem nhà đã chốt, hoặc buổi khách muốn đến. `isMine`: người xem chính là người hẹn. */
export function MessageTour({
  tourDate,
  tourPart,
  tour,
  isMine = false,
}: Pick<Lead, 'tourDate' | 'tourPart' | 'tour'> & { isMine?: boolean }) {
  const { t, i18n } = useTranslation();
  const locale = useLocale();
  if (tour) {
    return (
      <div className="flex gap-2">
        <CalendarDays aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
        <div>
          <p className="font-medium">{t('visitTime.when', { when: formatVisit(tour, locale) })}</p>
          <p
            className={cn(
              'text-small text-text-muted',
              tour.reply === 'accepted' && 'text-primary',
              tour.reply === 'declined' && 'text-danger',
            )}
          >
            {t(`visitTime.${isMine ? 'mine' : 'reply'}.${tour.reply}`)}
          </p>
          {tour.replyNote ? (
            <p className="max-w-[65ch] text-small break-words whitespace-pre-line">
              {tour.replyNote}
            </p>
          ) : null}
        </div>
      </div>
    );
  }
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
