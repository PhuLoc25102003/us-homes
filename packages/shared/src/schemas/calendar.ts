import { z } from 'zod';
import { envelope } from './api';
import { tourPartSchema, tourReplySchema } from './lead';
import { clockSchema, timeZoneSchema } from './open-house';

/** Một lần hỏi tối đa sáu tuần, vừa một trang lịch tháng. */
export const MAX_CALENDAR_DAYS = 42;
/** Mỗi loại việc trong một ngày trả tối đa chừng này dòng. */
export const MAX_CALENDAR_ITEMS = 100;
/** Số việc ghi thẳng trong một ô của lịch tháng. */
export const CALENDAR_DAY_PREVIEW = 3;

/** `today`: hôm nay ở chỗ người xem. Cuộc gọi lại đã quá hạn được dồn về ngày này. */
const calendarScopeSchema = z.object({
  today: z.iso.date(),
  /** Chỉ việc của người này. Ghi chú riêng luôn là của người xem. */
  agentId: z.string().min(1).max(100).optional(),
});

export const calendarDaysQuerySchema = calendarScopeSchema
  .extend({ from: z.iso.date(), to: z.iso.date() })
  .refine(
    ({ from, to }) => {
      const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
      return days >= 0 && days < MAX_CALENDAR_DAYS;
    },
    { path: ['to'], message: `Ask for at most ${MAX_CALENDAR_DAYS} days` },
  );
export type CalendarDaysQuery = z.infer<typeof calendarDaysQuerySchema>;
export const calendarQuerySchema = calendarScopeSchema.extend({ day: z.iso.date() });
export type CalendarQuery = z.infer<typeof calendarQuerySchema>;

export const CALENDAR_KINDS = [
  'timeOff',
  'callBack',
  'sellerCallBack',
  'visit',
  'openHouse',
  'note',
] as const;

export const calendarItemSchema = z.object({
  id: z.string(),
  kind: z.enum(CALENDAR_KINDS),
  /** Tên khách, địa chỉ, người nghỉ, hoặc nội dung ghi chú. */
  title: z.string(),
  /** Căn nhà của buổi xem hay cuộc gọi lại. */
  address: z.string().nullable(),
  /** Buổi khách muốn đến, khi chưa chốt giờ. */
  part: tourPartSchema.nullable(),
  startsAt: z.string().nullable(),
  endsAt: z.string().nullable(),
  timeZone: timeZoneSchema.nullable(),
  /** Giờ của ghi chú, trên đồng hồ người viết. */
  time: z.string().nullable(),
  /** Khách trả lời giờ hẹn ra sao. */
  reply: tourReplySchema.nullable(),
  /** Người phụ trách. */
  agentName: z.string().nullable(),
  leadId: z.string().nullable(),
  /** Chỉ có khi người xem sửa được căn nhà. */
  listingId: z.string().nullable(),
});
export type CalendarItem = z.infer<typeof calendarItemSchema>;
export const calendarResponseSchema = envelope(
  z.object({
    items: z.array(calendarItemSchema),
    /** Có loại việc nhiều hơn `MAX_CALENDAR_ITEMS`. */
    isCut: z.boolean(),
  }),
);

export const calendarDaySchema = z.object({
  day: z.string(),
  count: z.number(),
  /** Tối đa `CALENDAR_DAY_PREVIEW` việc đầu ngày. Ngày nghỉ của người khác đứng sau việc phải làm. */
  items: z.array(calendarItemSchema),
});
export type CalendarDay = z.infer<typeof calendarDaySchema>;
/** Ngày không có việc thì không có dòng. */
export const calendarDaysResponseSchema = envelope(z.array(calendarDaySchema));

export const createCalendarNoteSchema = z.object({
  day: z.iso.date(),
  time: clockSchema.nullable().default(null),
  text: z.string().trim().min(1).max(300),
});
export type CreateCalendarNoteInput = z.infer<typeof createCalendarNoteSchema>;
export const calendarNoteResponseSchema = envelope(z.object({ id: z.string() }));
