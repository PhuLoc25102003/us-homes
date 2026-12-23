import { z } from 'zod';
import { envelope } from './api';
import { roleSchema } from './auth';
import { pageMetaSchema, pagePaginationSchema } from './pagination';

/** Gửi bằng POST: từ khoá thường là email, không để nằm trên URL và trong log. */
export const userSearchSchema = pagePaginationSchema.extend({
  text: z.string().trim().max(100).default(''),
  role: roleSchema.optional(),
  brokerageId: z.string().min(1).max(100).optional(),
  isLocked: z.boolean().optional(),
});
export type UserSearch = z.infer<typeof userSearchSchema>;

/** Một tài khoản, chỉ cho ADMIN xem. */
export const userSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: roleSchema,
  brokerageName: z.string().nullable(),
  isLocked: z.boolean(),
});
export type UserSummary = z.infer<typeof userSummarySchema>;
export const userPageSchema = z.object({
  data: z.array(userSummarySchema),
  meta: pageMetaSchema,
});

export const userDetailSchema = userSummarySchema.extend({
  brokerageId: z.string().nullable(),
  createdAt: z.string(),
  emailVerified: z.boolean(),
  mfaEnabled: z.boolean(),
  logins: z.array(z.enum(['password', 'google', 'apple'])),
  homeCount: z.number(),
  clientCount: z.number(),
  /** Người cùng công ty nhận được nhà và khách khi người này rời đi. */
  coworkers: z.array(z.object({ id: z.string(), name: z.string() })),
  /** `false` với tài khoản ADMIN, kể cả của chính mình: chỉ đổi trong database. */
  canEdit: z.boolean(),
});
export type UserDetail = z.infer<typeof userDetailSchema>;
export const userDetailResponseSchema = envelope(userDetailSchema);

export const updateUserAccessSchema = z
  .object({
    role: z.enum(['BUYER', 'AGENT', 'BROKER_ADMIN']),
    brokerageId: z.string().min(1).max(100).nullable(),
    /** Khi rời công ty cũ: ai nhận nhà và khách. `null` là để trống, quản lý công ty lo. */
    transferToId: z.string().min(1).max(100).nullable().default(null),
  })
  .refine(({ role, brokerageId }) => (role === 'BUYER') === (brokerageId === null), {
    path: ['brokerageId'],
    message: 'Staff need a brokerage, buyers have none',
  });
export type UpdateUserAccessInput = z.infer<typeof updateUserAccessSchema>;
