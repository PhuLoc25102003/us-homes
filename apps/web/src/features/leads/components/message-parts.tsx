'use client';

import type { Lead } from '@homes/shared';
import { CalendarDays, Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppLink } from '@/components/common/app-link';
import { CallButton } from '@/components/common/call-button';
import { Button } from '@/components/ui/button';
import { formatClock, formatDay, formatShortDay, formatVisit } from '@/lib/format-day';
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';

/**
 * Chép email, và gọi cho khách. Không dùng link `mailto:`: máy chưa gắn ứng dụng mail thì bấm vào không
 * có gì xảy ra. Trả lời khách thì dùng `ReplyDraft`.
 */
export function ContactButtons({ email, phone }: Pick<Lead, 'email' | 'phone'>) {
  const { t } = useTranslation();
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('inbox.emailCopied'));
    } catch {
      toast.error(t('inbox.emailCopyFailed'));
    }
  };
  return (
    <>
      {email ? (
        <Button
          variant="secondary"
          className="max-w-full"
          aria-label={t('inbox.copyEmail', { email })}
          onClick={() => void copy(email)}
        >
          <Copy aria-hidden className="size-5 shrink-0" />
          <span className="truncate">{email}</span>
        </Button>
      ) : null}
      {phone ? <CallButton phone={phone} /> : null}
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

/** Một dòng về buổi xem nhà, cho danh sách. */
export function TourLine({
  tour,
  tourDate,
  tourPart,
}: Pick<Lead, 'tour' | 'tourDate' | 'tourPart'>) {
  const { t } = useTranslation();
  const locale = useLocale();
  if (!tourDate || !tourPart) return null;
  const time = tour
    ? formatClock(tour.startsAt, tour.timeZone, locale)
    : t(`tour.parts.${tourPart}`).toLowerCase();
  return (
    <span className="flex items-center gap-2 text-small">
      <CalendarDays aria-hidden className="size-4 shrink-0 text-primary" />
      <span className="truncate">{`${formatShortDay(tourDate, locale)}, ${time}`}</span>
    </span>
  );
}
