import type { Locale } from './i18n/config';

/** Bản tiếng Tây Ban Nha của nước Mỹ mới có tên múi giờ như CST thay vì GMT-6. */
export const FORMAT_LOCALE: Record<Locale, string> = {
  en: 'en-US',
  es: 'es-US',
  zh: 'zh',
  tl: 'fil',
  vi: 'vi',
  ar: 'ar',
  ko: 'ko',
};

/** "Thursday, December 24, 2:30 PM PST", theo giờ nơi có nhà. */
export const formatVisit = (
  { startsAt, timeZone }: { startsAt: string; timeZone: string },
  locale: Locale,
) =>
  new Intl.DateTimeFormat(FORMAT_LOCALE[locale], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  }).format(new Date(startsAt));

/** Ngày hẹn không có giờ, nên phải đọc theo UTC để không bị lùi một ngày. */
export const formatDay = (day: string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(day));
