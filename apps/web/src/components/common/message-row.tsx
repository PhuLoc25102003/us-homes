import type { FollowUp } from '@homes/shared';
import { BellRing, Reply } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { formatShortDay } from '@/lib/format-day';
import { useLocale } from '@/lib/use-locale';
import { cn } from '@/lib/utils';
import { LocalTime } from './local-time';

interface Props extends Pick<FollowUp, 'status' | 'remindOn'> {
  name: string;
  createdAt: string;
  /** Có việc mới mà người xem chưa mở. */
  isUnread?: boolean;
  /** Vài dòng ngắn dưới tên. */
  children?: ReactNode;
}

/** Tóm tắt một tin trong danh sách: ai, lúc nào, và còn phải làm gì. */
export function MessageRow({
  name,
  createdAt,
  status,
  remindOn,
  isUnread = false,
  children,
}: Props) {
  const { t } = useTranslation();
  const locale = useLocale();
  return (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className={cn('min-w-0 truncate', isUnread && 'font-semibold')}>{name}</span>
        <LocalTime
          value={createdAt}
          dateOnly
          className={cn(
            'shrink-0 text-tiny whitespace-nowrap',
            isUnread ? 'font-semibold text-primary' : 'text-text-muted',
          )}
        />
      </span>
      {children}
      <span className="flex flex-wrap items-center gap-x-3 text-small text-text-muted">
        <span>{t(`inbox.status.${status}`)}</span>
        {remindOn && status !== 'closed' ? (
          <span className="inline-flex items-center gap-1">
            <BellRing aria-hidden className="size-4" />
            <span className="sr-only">{t('remind.add')}</span>
            {formatShortDay(remindOn, locale)}
          </span>
        ) : null}
        {isUnread ? (
          <span className="ms-auto size-2.5 rounded-full bg-primary">
            <span className="sr-only">{t('inbox.unread')}</span>
          </span>
        ) : null}
      </span>
    </>
  );
}

/** Lời gần nhất, một dòng. Có mũi tên khi là lời của bên mình. */
export function LastWords({
  text,
  fromClient,
  isUnread,
}: {
  text: string;
  fromClient: boolean;
  isUnread: boolean;
}) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        'flex min-w-0 items-baseline gap-1 text-small',
        isUnread ? 'font-semibold' : 'text-text-muted',
      )}
    >
      {fromClient ? null : (
        <>
          <Reply aria-hidden className="size-4 shrink-0 self-center text-text-muted" />
          <span className="sr-only">{t('inbox.answered')}</span>
        </>
      )}
      <span dir="auto" className="truncate">
        {text}
      </span>
    </span>
  );
}

/** Phần chỉ người trong công ty thấy, tách khỏi lời trao đổi với khách. */
export function TeamSection({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3 border-t border-border pt-5">
      <h3 className="text-small font-medium text-text-muted">{t('inbox.team')}</h3>
      {children}
    </div>
  );
}
