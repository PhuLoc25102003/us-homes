import { TZDate } from '@date-fns/tz';
import type { TimeZone } from '@homes/shared';

/** Ngày `2026-12-25` và giờ `13:30` trên đồng hồ ở `timeZone` thành một thời điểm. */
export function instantOf(date: string, time: string, timeZone: TimeZone): Date {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return new Date(+new TZDate(year, month - 1, day, hours, minutes, timeZone));
}

/** Ngày và giờ trên đồng hồ ở `timeZone`, dạng `2026-12-25` và `13:30`. Ngược với `instantOf`. */
export function clockAt(instant: Date, timeZone: string): { day: string; time: string } {
  const [day = '', rest = ''] = new TZDate(+instant, timeZone).toISOString().split('T');
  return { day, time: rest.slice(0, 5) };
}
