import { z } from 'zod';
import { envelope } from './api';

/** Danh sách mở ra để chọn nhanh, nên dài hơn chừng này thì phải bớt. */
export const MAX_SAVED_REPLIES = 50;

/** `text` có thể có `{name}`, `{firstName}`, `{address}`: web thay bằng khách đang trả lời. */
export const savedReplySchema = z.object({ id: z.string(), text: z.string() });
export type SavedReply = z.infer<typeof savedReplySchema>;
export const savedRepliesResponseSchema = envelope(z.array(savedReplySchema));
export const savedReplyResponseSchema = envelope(savedReplySchema);

export const createSavedReplySchema = z.object({ text: z.string().trim().min(1).max(3000) });
export type CreateSavedReplyInput = z.infer<typeof createSavedReplySchema>;
