import type { FollowUp } from '@homes/shared';
import { BellRing } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { formatShortDay } from '@/lib/format-day';
import { useLocale } from '@/lib/use-locale';
import { cn } from '@/lib/utils';
import { LocalTime } from './local-time';

interface Props extends Pick<FollowUp, 'status' | 'remindOn'> {
  name: string;
  createdAt: string;
  /** Vài dòng ngắn dưới tên. */
  children?: ReactNode;
}

/** Tóm tắt một tin trong danh sách: ai, lúc nào, và còn phải làm gì. */
export function MessageRow({ name, createdAt, status, remindOn, children }: Props) {
  const { t } = useTranslation();
  const locale = useLocale();
  const isNew = status === 'new';
  return (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className={cn('min-w-0 truncate', isNew ? 'font-semibold' : 'font-medium')}>
          {name}
        </span>
        <LocalTime
          value={createdAt}
          dateOnly
          className="shrink-0 text-tiny whitespace-nowrap text-text-muted"
        />
      </span>
      {children}
      <span className="flex flex-wrap items-center gap-x-3 text-small text-text-muted">
        <span className={cn('inline-flex items-center gap-2', isNew && 'font-medium text-primary')}>
          {isNew ? <span aria-hidden className="size-2 rounded-full bg-primary" /> : null}
          {t(`inbox.status.${status}`)}
        </span>
        {remindOn && status !== 'closed' ? (
          <span className="inline-flex items-center gap-1">
            <BellRing aria-hidden className="size-4" />
            <span className="sr-only">{t('remind.add')}</span>
            {formatShortDay(remindOn, locale)}
          </span>
        ) : null}
      </span>
    </>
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
