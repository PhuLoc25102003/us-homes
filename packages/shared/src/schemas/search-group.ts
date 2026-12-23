import { z } from 'zod';
import { envelope } from './api';
import { listingCardSchema } from './listing';
import { pageMetaSchema, pagePaginationSchema } from './pagination';

/** Số người tối đa cùng tìm nhà trong một nhóm. */
export const SEARCH_GROUP_MAX = 6;
/** Link mời dùng được bấy nhiêu ngày. */
export const SEARCH_GROUP_INVITE_DAYS = 7;

/** Chỉ có tên: email và mã tài khoản không trả cho người khác trong nhóm. */
export const searchGroupMemberSchema = z.object({ name: z.string(), isMe: z.boolean() });
export type SearchGroupMember = z.infer<typeof searchGroupMemberSchema>;

/** `null` khi chưa ở nhóm nào. */
export const searchGroupResponseSchema = envelope(
  z.object({ members: z.array(searchGroupMemberSchema) }).nullable(),
);

export const searchGroupTokenSchema = z.object({ token: z.string().min(1).max(100) });
export type SearchGroupTokenInput = z.infer<typeof searchGroupTokenSchema>;

/** Mã chỉ hiện một lần này. Web tự ghép thành link. */
export const searchGroupInviteResponseSchema = envelope(searchGroupTokenSchema);

export const searchGroupOfferResponseSchema = envelope(z.object({ names: z.array(z.string()) }));

export const searchGroupHomesQuerySchema = pagePaginationSchema.extend({
  limit: pagePaginationSchema.shape.limit.default(24),
});
export type SearchGroupHomesQuery = z.infer<typeof searchGroupHomesQuerySchema>;

/** Nhà ai đó trong nhóm đã lưu. Không kèm ghi chú, điểm hay sổ đi xem của ai. */
export const searchGroupHomeSchema = listingCardSchema.extend({
  savedBy: z.array(searchGroupMemberSchema),
});
export type SearchGroupHome = z.infer<typeof searchGroupHomeSchema>;

export const searchGroupHomesResponseSchema = z.object({
  data: z.array(searchGroupHomeSchema),
  meta: pageMetaSchema,
});
