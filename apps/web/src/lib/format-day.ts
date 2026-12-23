/** Ngày hẹn không có giờ, nên phải đọc theo UTC để không bị lùi một ngày. */
export const formatDay = (day: string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(day));
