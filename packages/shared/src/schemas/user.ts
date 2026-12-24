import { z } from 'zod';
import { envelope } from './api';
import { roleSchema } from './auth';
import { brokerageSizeSchema } from './brokerage';
import { pageMetaSchema, pagePaginationSchema } from './pagination';

/** Gửi bằng POST: từ khoá thường là email, không để nằm trên URL và trong log. */
export const userSearchSchema = pagePaginationSchema.extend({
  text: z.string().trim().max(100).default(''),
  role: roleSchema.optional(),
  brokerageId: z.string().min(1).max(100).optional(),
  isLocked: z.boolean().optional(),
  /** Nhân viên còn vào được mà chưa bật xác thực hai lớp. */
  needsMfa: z.boolean().optional(),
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

/** Số liệu cho ADMIN. Không có gì về khách của các công ty. */
export const siteOverviewSchema = z.object({
  /** Nhà đang bán do người trong trang nhập, không gồm nhà từ MLS. */
  homesForSale: z.number(),
  lockedCount: z.number(),
  /** Nhân viên của các công ty và người hỗ trợ, không tính tài khoản bị khoá. */
  staffCount: z.number(),
  staffWithoutMfa: z.object({
    count: z.number(),
    /** Vài người đầu theo tên. */
    people: z.array(
      z.object({ id: z.string(), name: z.string(), brokerageName: z.string().nullable() }),
    ),
  }),
  /** Tài khoản mới, theo vai trò hiện nay. Cũ trước, `start` là thứ Hai theo UTC. */
  weeks: z.array(z.object({ start: z.string(), buyers: z.number(), staff: z.number() })),
  /** Công ty có nhiều nhà đang bán nhất đứng đầu. */
  brokerages: z.object({ count: z.number(), top: z.array(brokerageSizeSchema) }),
});
export type SiteOverview = z.infer<typeof siteOverviewSchema>;
export const siteOverviewResponseSchema = envelope(siteOverviewSchema);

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
