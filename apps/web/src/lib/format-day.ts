import type { Locale } from './i18n/config';

/** Bản tiếng Tây Ban Nha của nước Mỹ và tiếng Pháp của Canada mới có tên múi giờ thay vì GMT-6. */
export const FORMAT_LOCALE: Record<Locale, string> = {
  en: 'en-US',
  es: 'es-US',
  zh: 'zh',
  tl: 'fil',
  vi: 'vi',
  ar: 'ar',
  fr: 'fr-CA',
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

/** Như `formatDay`, kèm năm. */
export const formatFullDay = (day: string, locale: Locale) =>
  new Intl.DateTimeFormat(FORMAT_LOCALE[locale], { dateStyle: 'full', timeZone: 'UTC' }).format(
    new Date(day),
  );

/** "Thu, Dec 24, 2026", ngăn giữa các ngày của cuộc trò chuyện. */
export const formatChatDay = (day: string, locale: Locale) =>
  new Intl.DateTimeFormat(FORMAT_LOCALE[locale], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(day));

/** "Dec 24", cho dòng hẹp. */
export const formatShortDay = (day: string, locale: Locale) =>
  new Intl.DateTimeFormat(FORMAT_LOCALE[locale], {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(day));

/** ["Thu", "Dec 24"], hai dòng của một nút chọn ngày. */
export const formatWeekday = (day: string, locale: Locale) =>
  [
    new Intl.DateTimeFormat(FORMAT_LOCALE[locale], { weekday: 'short', timeZone: 'UTC' }).format(
      new Date(day),
    ),
    formatShortDay(day, locale),
  ] as const;

/** "2:30 PM PST", theo giờ nơi có nhà. */
export const formatClock = (instant: string, timeZone: string, locale: Locale) =>
  new Intl.DateTimeFormat(FORMAT_LOCALE[locale], {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  }).format(new Date(instant));

/** Như `formatClock` nhưng không ghi múi giờ, cho chỗ hẹp. */
export const formatTimeAt = (instant: string, timeZone: string, locale: Locale) =>
  new Intl.DateTimeFormat(FORMAT_LOCALE[locale], {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  }).format(new Date(instant));

/** Giờ `13:30` viết theo thói quen của từng ngôn ngữ. */
export const formatTime = (time: string, locale: Locale) =>
  new Intl.DateTimeFormat(FORMAT_LOCALE[locale], {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(`1970-01-01T${time}Z`));

/** `2026-12-25` thành nửa đêm hôm đó theo giờ máy, như thư viện lịch cần. */
export const dateOfDay = (day: string) => new Date(`${day}T00:00:00`);
/** Ngược với `dateOfDay`. */
export const dayOfDate = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
