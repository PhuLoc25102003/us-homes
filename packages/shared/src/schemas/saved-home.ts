import { z } from 'zod';
import { envelope } from './api';
import { listingCardSchema } from './listing';

export const SAVED_HOME_NOTE_MAX = 500;

/** Nhà đã lưu kèm ghi chú riêng. Chỉ người lưu đọc được ghi chú. */
export const savedHomeSchema = listingCardSchema.extend({ note: z.string().default('') });
export type SavedHome = z.infer<typeof savedHomeSchema>;

export const savedHomeListResponseSchema = envelope(z.array(savedHomeSchema));

/** Chuỗi rỗng là xoá ghi chú. */
export const savedHomeNoteSchema = z.object({ note: z.string().trim().max(SAVED_HOME_NOTE_MAX) });
export type SavedHomeNoteInput = z.infer<typeof savedHomeNoteSchema>;
