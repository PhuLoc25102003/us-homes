import { z } from 'zod';
import { envelope } from './api';
import {
  appLocaleSchema,
  displayNameSchema,
  emailSchema,
  linkTokenSchema,
  newPasswordSchema,
  roleSchema,
} from './auth';
import { isoDay } from './iso-day';
import { cursorMetaSchema, cursorPaginationSchema } from './pagination';

/** Hồ sơ công khai của agent. Không có email hay dữ liệu riêng. */
export const agentSchema = z.object({
  id: z.string(),
  name: z.string(),
  photoUrl: z.string().nullable(),
  bio: z.string(),
  licenseNumber: z.string().nullable(),
});
export type Agent = z.infer<typeof agentSchema>;

/** Thành phố có nhà đang bán, nhiều nhà trước. Danh sách agent và trang của từng người dùng chung. */
const agentAreasSchema = z.array(z.object({ city: z.string(), state: z.string() })).default([]);

/**
 * Trang riêng của agent, kèm số liệu của mọi nhà đang bán: trang chỉ tải những nhà mới nhất.
 * Có giá trị mặc định vì cache của web có thể còn câu trả lời từ trước khi có các trường này.
 */
export const agentDetailSchema = agentSchema.extend({
  homeCount: z.number().default(0),
  minPriceUsd: z.number().nullable().default(null),
  maxPriceUsd: z.number().nullable().default(null),
  areas: agentAreasSchema,
});
export type AgentDetail = z.infer<typeof agentDetailSchema>;
export const agentResponseSchema = envelope(agentDetailSchema);

/** Agent trong danh sách, kèm tóm tắt nhà đang bán. Giá trị mặc định: như `agentDetailSchema`. */
export const agentSummarySchema = agentSchema.extend({
  homeCount: z.number().default(0),
  areas: agentAreasSchema,
  /** Ảnh bìa của vài nhà mới nhất. */
  homePhotos: z.array(z.string()).default([]),
});
export type AgentSummary = z.infer<typeof agentSummarySchema>;
export const agentPageSchema = z.object({
  data: z.array(agentSummarySchema),
  meta: cursorMetaSchema,
});

/** Kỳ nghỉ đang diễn ra hoặc sắp tới. */
const awaySchema = z.object({
  /** Ngày nghỉ đầu tiên khi chưa tới. `null` khi đang nghỉ hoặc không có kỳ nghỉ. */
  awayFrom: z.iso.date().nullable(),
  /** Ngày nghỉ cuối cùng, tính cả ngày đó. `null` khi không có kỳ nghỉ. */
  awayUntil: z.iso.date().nullable(),
});
export type Away = z.infer<typeof awaySchema>;
const colleagueSchema = z.object({ id: z.string(), name: z.string() });
/** Kỳ nghỉ kèm người trực thay và việc bị trùng, cho chính người nghỉ và quản lý của họ. */
const awayPlanSchema = awaySchema.extend({
  /** Người nhận khách trong kỳ nghỉ. `null` khi chưa chọn hoặc không có kỳ nghỉ. */
  cover: colleagueSchema.nullable(),
  /** Việc đã hẹn rơi vào kỳ nghỉ. `null` khi không có kỳ nghỉ. */
  awayWork: z.object({ visits: z.number(), callBacks: z.number() }).nullable(),
});
export type AwayPlan = z.infer<typeof awayPlanSchema>;
export const MAX_AWAY_DAYS = 365;
/**
 * `from` là `null` thì nghỉ ngay. `until` là `null` thì đi làm lại. Nới một ngày vì ngày của người dùng
 * có thể lệch với UTC.
 */
export const setAwaySchema = z
  .object({
    from: z.iso.date().nullable().default(null),
    until: z.iso
      .date()
      .refine((day) => day >= isoDay(-1) && day <= isoDay(MAX_AWAY_DAYS + 1), 'Choose another day')
      .nullable(),
    /** Người trực thay, cùng công ty. */
    coverId: z.string().min(1).max(100).nullable().default(null),
  })
  .refine(({ from, until }) => !from || !until || from <= until, {
    path: ['until'],
    message: 'The last day comes before the first day',
  });
export type SetAwayInput = z.infer<typeof setAwaySchema>;

/** Hồ sơ của chính agent, kể cả khi chưa đăng. */
export const agentProfileSchema = agentSchema.omit({ id: true }).extend({
  isPublished: z.boolean(),
  ...awayPlanSchema.shape,
  /** Đồng nghiệp đang nghỉ mà người này trực thay. */
  covering: z.array(colleagueSchema.extend({ awayUntil: z.iso.date() })),
  /** `false` khi máy chủ chưa có kho ảnh. */
  canUploadPhoto: z.boolean(),
});
export type AgentProfile = z.infer<typeof agentProfileSchema>;
export const agentProfileResponseSchema = envelope(agentProfileSchema);

/** Độ dài phần giới thiệu của agent. */
export const MAX_BIO_LENGTH = 1000;

/** Luật các bang yêu cầu ghi số giấy phép khi quảng cáo, nên thiếu thì không đăng được. */
export const updateAgentProfileSchema = z
  .object({
    name: displayNameSchema,
    licenseNumber: z.string().trim().max(50),
    bio: z.string().trim().max(MAX_BIO_LENGTH),
    isPublished: z.boolean(),
  })
  .refine(({ isPublished, licenseNumber }) => !isPublished || licenseNumber !== '', {
    path: ['licenseNumber'],
    message: 'Add your license number to publish',
  });
export type UpdateAgentProfileInput = z.infer<typeof updateAgentProfileSchema>;

/** Một nhân viên, chỉ cho người quản lý công ty xem. */
export const staffMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: roleSchema,
  mfaEnabled: z.boolean(),
  isLocked: z.boolean(),
  ...awaySchema.shape,
  /** Chính người đang xem: tự tắt ở trang tài khoản, cần mật khẩu. */
  isSelf: z.boolean(),
});
export type StaffMember = z.infer<typeof staffMemberSchema>;
/** Chi tiết một nhân viên, cho quản lý của họ. */
export const staffDetailSchema = staffMemberSchema.omit({ isSelf: true }).extend({
  ...awayPlanSchema.shape,
  createdAt: z.string(),
  licenseNumber: z.string().nullable(),
  isPublished: z.boolean(),
  /** Hỗ trợ của trang khoá: quản lý công ty không mở được. */
  isLockedBySupport: z.boolean(),
  homeCount: z.number(),
  clientCount: z.number(),
  /** Khách chưa ai liên hệ. */
  newClientCount: z.number(),
});
export type StaffDetail = z.infer<typeof staffDetailSchema>;
export const staffDetailResponseSchema = envelope(staffDetailSchema);

/** Tìm theo tên, không theo email: từ khoá nằm trên URL của API. */
export const staffQuerySchema = cursorPaginationSchema.extend({
  text: z.string().trim().max(100).default(''),
  role: roleSchema.optional(),
});
export type StaffQuery = z.infer<typeof staffQuerySchema>;

export const staffPageSchema = z.object({
  data: z.array(staffMemberSchema),
  meta: cursorMetaSchema,
});

/** Người phụ trách một căn nhà, một khách hay một yêu cầu bán nhà. `null` khi chưa có ai. */
export const assignedAgentSchema = z.object({ id: z.string(), name: z.string() }).nullable();
export type AssignedAgent = z.infer<typeof assignedAgentSchema>;

/** Giá trị của `agentId` khi lọc những thứ chưa ai phụ trách. */
export const NOBODY = 'none';

/** Người giao việc được: agent và quản lý đang hoạt động, có công ty. */
export const assigneeSchema = z.object({
  id: z.string(),
  name: z.string(),
  brokerageId: z.string(),
  brokerageName: z.string(),
  ...awaySchema.shape,
});
export type Assignee = z.infer<typeof assigneeSchema>;
export const assigneesResponseSchema = envelope(z.array(assigneeSchema));

const agentIdSchema = z.string().min(1).max(100);
export const assignAgentSchema = z.object({ agentId: agentIdSchema });
export type AssignAgentInput = z.infer<typeof assignAgentSchema>;
/** `null` là trả yêu cầu về cho cả công ty. */
export const assignSellerRequestSchema = z.object({ agentId: agentIdSchema.nullable() });
export type AssignSellerRequestInput = z.infer<typeof assignSellerRequestSchema>;

/** `locale` là ngôn ngữ của mail báo cho người bị gỡ. */
export const resetStaffMfaSchema = z.object({ locale: appLocaleSchema.default('en') });
export type ResetStaffMfaInput = z.infer<typeof resetStaffMfaSchema>;

/** Vai trò mà quản lý công ty giao được. ADMIN chỉ đặt trong database. */
export const staffRoleSchema = z.enum(['AGENT', 'BROKER_ADMIN']);
export type StaffRole = z.infer<typeof staffRoleSchema>;

export const changeStaffRoleSchema = z.object({ role: staffRoleSchema });
export type ChangeStaffRoleInput = z.infer<typeof changeStaffRoleSchema>;

/** Người nhận nhà và khách của người bị gỡ, phải cùng công ty. */
export const removeStaffSchema = z.object({ transferToId: z.string().min(1).max(100) });
export type RemoveStaffInput = z.infer<typeof removeStaffSchema>;

/** `locale` là ngôn ngữ của mail mời. */
export const createStaffInviteSchema = z.object({
  email: emailSchema,
  role: staffRoleSchema,
  locale: appLocaleSchema.default('en'),
});
export type CreateStaffInviteInput = z.infer<typeof createStaffInviteSchema>;

export const staffInviteSchema = z.object({
  id: z.string(),
  email: z.string(),
  role: staffRoleSchema,
  isExpired: z.boolean(),
});
export type StaffInvite = z.infer<typeof staffInviteSchema>;
export const staffInviteResponseSchema = envelope(staffInviteSchema);
export const staffInvitesResponseSchema = envelope(z.array(staffInviteSchema));

export const staffInviteTokenSchema = z.object({ token: linkTokenSchema });
export type StaffInviteTokenInput = z.infer<typeof staffInviteTokenSchema>;

/** Nội dung lời mời, cho người cầm link trong mail. */
export const staffInviteOfferSchema = z.object({
  brokerageName: z.string(),
  email: z.string(),
  role: staffRoleSchema,
  /** Email này chưa có tài khoản dùng được: phải đặt tên và mật khẩu. */
  needsAccount: z.boolean(),
});
export type StaffInviteOffer = z.infer<typeof staffInviteOfferSchema>;
export const staffInviteOfferResponseSchema = envelope(staffInviteOfferSchema);

/** `account` bắt buộc khi `needsAccount`. */
export const acceptStaffInviteSchema = staffInviteTokenSchema.extend({
  account: z.object({ displayName: displayNameSchema, password: newPasswordSchema }).optional(),
});
export type AcceptStaffInviteInput = z.infer<typeof acceptStaffInviteSchema>;
