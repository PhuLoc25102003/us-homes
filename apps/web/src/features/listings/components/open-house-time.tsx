'use client';

import type { OpenHouse } from '@homes/shared';
import { useSyncExternalStore } from 'react';
import type { Locale } from '@/lib/i18n/config';
import { useLocale } from '@/lib/use-locale';

/** Bản tiếng Tây Ban Nha của nước Mỹ mới có tên múi giờ như CST thay vì GMT-6. */
const FORMAT_LOCALE: Record<Locale, string> = {
  en: 'en-US',
  es: 'es-US',
  zh: 'zh',
  tl: 'fil',
  vi: 'vi',
  ar: 'ar',
  ko: 'ko',
};

const MINUTE_MS = 60_000;
const everyMinute = (onChange: () => void) => {
  const timer = setInterval(onChange, MINUTE_MS);
  return () => clearInterval(timer);
};

/**
 * Trang công khai nằm trong cache, nên buổi đã qua phải tự ẩn ở trình duyệt. Lúc dựng ở server thì
 * luôn hiện, để khớp với HTML trong cache.
 */
export function useIsOver({ endsAt }: Pick<OpenHouse, 'endsAt'>): boolean {
  return useSyncExternalStore(
    everyMinute,
    () => new Date(endsAt).getTime() <= Date.now(),
    () => false,
  );
}

/** "Sat, Dec 27, 1:00 – 3:00 PM CST", theo giờ nơi có nhà. */
export function OpenHouseTime({ openHouse }: { openHouse: OpenHouse }) {
  const locale = useLocale();
  const format = new Intl.DateTimeFormat(FORMAT_LOCALE[locale], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: openHouse.timeZone,
    timeZoneName: 'short',
  });
  return (
    // Node và trình duyệt có thể dùng khoảng trắng khác nhau quanh dấu gạch.
    <time dateTime={openHouse.startsAt} suppressHydrationWarning>
      {format.formatRange(new Date(openHouse.startsAt), new Date(openHouse.endsAt))}
    </time>
  );
}
