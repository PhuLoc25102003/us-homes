import { z } from 'zod';
import { envelope } from './api';

/** Múi giờ của nước Mỹ. Arizona không đổi giờ mùa hè nên có múi riêng. */
export const TIME_ZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
] as const;
export const timeZoneSchema = z.enum(TIME_ZONES);
export type TimeZone = z.infer<typeof timeZoneSchema>;

const STATES_BY_ZONE: Partial<Record<TimeZone, string>> = {
  'America/Chicago': 'AL AR IL IA KS LA MN MS MO NE ND OK SD TN TX WI',
  'America/Denver': 'CO ID MT NM UT WY',
  'America/Phoenix': 'AZ',
  'America/Los_Angeles': 'CA NV OR WA',
  'America/Anchorage': 'AK',
  'Pacific/Honolulu': 'HI',
};

/** Múi giờ của phần lớn bang. Vài bang có hai múi, nên chỉ là gợi ý để agent chọn lại. */
export const suggestTimeZone = (state: string): TimeZone =>
  TIME_ZONES.find((zone) => STATES_BY_ZONE[zone]?.split(' ').includes(state)) ?? 'America/New_York';

/** Buổi mở cửa sắp tới hoặc đang diễn ra. Giờ hiện theo `timeZone`, không theo máy người xem. */
export const openHouseSchema = z.object({
  id: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  timeZone: timeZoneSchema,
});
export type OpenHouse = z.infer<typeof openHouseSchema>;

/** Số buổi sắp tới của một căn nhà, và đặt trước tối đa bao nhiêu ngày. */
export const MAX_OPEN_HOUSES = 10;
export const MAX_OPEN_HOUSE_DAYS = 90;

/** Giờ trên đồng hồ, dạng `13:30`. */
export const clockSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
/** Ngày và giờ trên đồng hồ ở nơi có nhà. */
export const createOpenHouseSchema = z
  .object({
    date: z.iso.date(),
    startTime: clockSchema,
    endTime: clockSchema,
    timeZone: timeZoneSchema,
  })
  .refine(({ startTime, endTime }) => startTime < endTime, {
    path: ['endTime'],
    message: 'End after it starts',
  });
export type CreateOpenHouseInput = z.infer<typeof createOpenHouseSchema>;

export const openHouseListResponseSchema = envelope(z.array(openHouseSchema));
export const openHouseResponseSchema = envelope(openHouseSchema);
