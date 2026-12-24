export const DAY_MS = 86_400_000;

/** Thứ Hai của tuần này và các tuần trước, cũ trước, theo UTC như `date_trunc('week')`. */
export function lastWeeks(count: number): string[] {
  const today = new Date();
  const monday = today.getTime() - ((today.getUTCDay() + 6) % 7) * DAY_MS;
  return Array.from({ length: count }, (_, index) =>
    new Date(monday - (count - 1 - index) * 7 * DAY_MS).toISOString().slice(0, 10),
  );
}

/** Cột chỉ có ngày thành `2026-12-25`. */
export const dayOf = (date: Date | null) => date?.toISOString().slice(0, 10) ?? null;

/** Hawaii là nơi sang ngày mới muộn nhất, nên buổi hẹn hôm nay không mất sớm ở bất kỳ bang nào. */
const LATEST_UTC_OFFSET_MS = 10 * 3_600_000;
export const usToday = () =>
  new Date(new Date(Date.now() - LATEST_UTC_OFFSET_MS).toISOString().slice(0, 10));

/** Ngày nghỉ đã qua thì người đó đi làm lại rồi. */
export const awayDay = (until: Date | null) => (until && until >= usToday() ? dayOf(until) : null);
