const HOUR = 60;
const DAY = 24 * HOUR;

/** `25 minutes`, `3 hours`, `2 days`: một đơn vị là đủ để biết nhanh hay chậm. */
export function formatDuration(minutes: number, locale: string): string {
  const [value, unit] =
    minutes < HOUR - 0.5
      ? [Math.max(1, minutes), 'minute']
      : minutes < 2 * DAY
        ? [minutes / HOUR, 'hour']
        : [minutes / DAY, 'day'];
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit,
    unitDisplay: 'long',
    maximumFractionDigits: 0,
  }).format(value);
}
