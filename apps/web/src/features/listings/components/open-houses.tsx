'use client';

import type { OpenHouse } from '@homes/shared';
import { CalendarDays } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SHEET } from '@/components/common/frame';
import { OpenHouseTime, useIsOver } from './open-house-time';

/** Dòng nhỏ trên thẻ nhà. Dữ liệu trong cache có thể có từ trước khi có trường này. */
export function NextOpenHouse({ openHouse }: { openHouse: OpenHouse | null | undefined }) {
  return openHouse ? <Next openHouse={openHouse} /> : null;
}

function Next({ openHouse }: { openHouse: OpenHouse }) {
  const { t } = useTranslation();
  if (useIsOver(openHouse)) return null;
  return (
    <p className="flex items-start gap-2 text-small font-medium text-primary">
      <CalendarDays aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>
        {t('openHouse.label')} <OpenHouseTime openHouse={openHouse} />
      </span>
    </p>
  );
}

function Row({ openHouse }: { openHouse: OpenHouse }) {
  if (useIsOver(openHouse)) return null;
  return (
    <li className="flex items-start gap-3 border-t border-border py-3 font-medium last:pb-0">
      <CalendarDays aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
      <OpenHouseTime openHouse={openHouse} />
    </li>
  );
}

/** Các buổi mở cửa ở trang nhà. Buổi cuối qua thì cả phần tự ẩn. */
export function OpenHouses({
  openHouses,
  hint,
  frame = SHEET,
}: {
  openHouses: OpenHouse[];
  hint?: string;
  /** Khung của cả phần, đổi khi đặt cạnh các khung có viền. */
  frame?: string;
}) {
  const last = openHouses.toSorted((a, b) => a.endsAt.localeCompare(b.endsAt)).at(-1);
  return last ? <Section openHouses={openHouses} last={last} hint={hint} frame={frame} /> : null;
}

function Section({
  openHouses,
  last,
  hint,
  frame,
}: {
  openHouses: OpenHouse[];
  last: OpenHouse;
  hint: string | undefined;
  frame: string;
}) {
  const { t } = useTranslation();
  if (useIsOver(last)) return null;
  return (
    <section aria-labelledby="open-houses-title" className={frame}>
      <h2 id="open-houses-title" className="font-display text-h1 font-light text-balance">
        {t('openHouse.title')}
      </h2>
      <p className="mt-1 mb-3 text-text-muted">{hint ?? t('openHouse.hint')}</p>
      <ul>
        {openHouses.map((openHouse) => (
          <Row key={openHouse.id} openHouse={openHouse} />
        ))}
      </ul>
    </section>
  );
}
