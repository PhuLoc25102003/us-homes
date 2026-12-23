import { z } from 'zod';
import { envelope } from './api';
import { listingCardSchema } from './listing';

export const SAVED_HOME_NOTE_MAX = 500;

/** Các thứ cần xem khi đến nhà, theo thứ tự đi một vòng. Chỉ nói về căn nhà, không về khu dân cư. */
export const VISIT_GROUPS = {
  outside: ['roof', 'walls', 'yard', 'parking'],
  inside: ['layout', 'light', 'kitchen', 'storage', 'smell', 'noise'],
  systems: ['water', 'heating', 'windows', 'outlets', 'signal'],
} as const;
export type VisitItem = (typeof VISIT_GROUPS)[keyof typeof VISIT_GROUPS][number];

const visitMark = z.enum(['good', 'problem']).optional();
export type VisitMark = NonNullable<z.infer<typeof visitMark>>;

/** Thứ chưa xem thì không có khoá. */
export const visitChecksSchema = z.object({
  roof: visitMark,
  walls: visitMark,
  yard: visitMark,
  parking: visitMark,
  layout: visitMark,
  light: visitMark,
  kitchen: visitMark,
  storage: visitMark,
  smell: visitMark,
  noise: visitMark,
  water: visitMark,
  heating: visitMark,
  windows: visitMark,
  outlets: visitMark,
  signal: visitMark,
} satisfies Record<VisitItem, typeof visitMark>);
export type VisitChecks = z.infer<typeof visitChecksSchema>;

export const MAX_RATING = 5;

/** Ghi đè cả điểm lẫn danh sách. `rating: null` là chưa chấm. */
export const visitSchema = z.object({
  rating: z.number().int().min(1).max(MAX_RATING).nullable(),
  checks: visitChecksSchema,
});
export type Visit = z.infer<typeof visitSchema>;

export const VISIT_ITEMS: readonly VisitItem[] = Object.values(VISIT_GROUPS).flat();
export const problemsOf = (checks: VisitChecks) =>
  VISIT_ITEMS.filter((item) => checks[item] === 'problem');
/** Khách đã ghi gì sau khi xem hay chưa. */
export const hasVisit = ({ rating, checks }: Visit) =>
  rating !== null || VISIT_ITEMS.some((item) => checks[item]);

/** Nhà đã lưu kèm ghi chú và sổ đi xem. Chỉ người lưu đọc được các phần này. */
export const savedHomeSchema = listingCardSchema.extend({
  note: z.string().default(''),
  rating: visitSchema.shape.rating.default(null),
  checks: visitChecksSchema.default({}),
});
export type SavedHome = z.infer<typeof savedHomeSchema>;

export const savedHomeListResponseSchema = envelope(z.array(savedHomeSchema));

/** Chuỗi rỗng là xoá ghi chú. */
export const savedHomeNoteSchema = z.object({ note: z.string().trim().max(SAVED_HOME_NOTE_MAX) });
export type SavedHomeNoteInput = z.infer<typeof savedHomeNoteSchema>;
