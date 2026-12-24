import { describe, expect, it } from 'vitest';
import { dateOfDay, dayOfDate, formatClock, formatTime } from './format-day';

describe('ngày giờ của lịch', () => {
  it('đổi qua lại không lệch ngày', () => {
    for (const day of ['2026-01-01', '2026-03-08', '2026-12-31']) {
      expect(dayOfDate(dateOfDay(day))).toBe(day);
    }
  });

  it('giờ hiện theo nơi có nhà, không theo máy', () => {
    const text = formatClock('2030-06-10T21:30:00Z', 'America/Los_Angeles', 'en');
    expect(text.replace(/\s/g, ' ')).toBe('2:30 PM PDT');
    expect(formatTime('09:05', 'en').replace(/\s/g, ' ')).toBe('9:05 AM');
  });
});
