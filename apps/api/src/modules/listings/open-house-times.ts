import { TZDate } from '@date-fns/tz';
import type { CreateOpenHouseInput, TimeZone } from '@homes/shared';

/** Giờ trên đồng hồ ở nơi có nhà thành một thời điểm. */
export function toInstants({ date, startTime, endTime, timeZone }: CreateOpenHouseInput) {
  const at = (time: string) => {
    const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
    const [hours = 0, minutes = 0] = time.split(':').map(Number);
    return new Date(+new TZDate(year, month - 1, day, hours, minutes, timeZone));
  };
  return { startsAt: at(startTime), endsAt: at(endTime), timeZone };
}

/** Phần chưa qua của cuối tuần này: từ 0 giờ thứ bảy tới hết chủ nhật ở múi giờ đó. */
export function weekendIn(timeZone: TimeZone, now = new Date()) {
  const today = new TZDate(+now, timeZone);
  const daysToMonday = today.getDay() === 0 ? 1 : 8 - today.getDay();
  const midnight = (days: number) =>
    new TZDate(today.getFullYear(), today.getMonth(), today.getDate() + days, timeZone);
  return {
    from: new Date(Math.max(+now, +midnight(daysToMonday - 2))),
    to: new Date(+midnight(daysToMonday)),
  };
}
