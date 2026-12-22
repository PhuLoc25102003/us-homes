import { z } from 'zod';
import { envelope } from './api';
import { appLocaleSchema, displayNameSchema, roleSchema } from './auth';
import { cursorMetaSchema } from './pagination';

/** Hồ sơ công khai của agent. Không có email hay dữ liệu riêng. */
export const agentSchema = z.object({
  id: z.string(),
  name: z.string(),
  photoUrl: z.string().nullable(),
  bio: z.string(),
  licenseNumber: z.string().nullable(),
});
export type Agent = z.infer<typeof agentSchema>;

export const agentResponseSchema = envelope(agentSchema);
export const agentPageSchema = z.object({ data: z.array(agentSchema), meta: cursorMetaSchema });

/** Hồ sơ của chính agent, kể cả khi chưa đăng. */
export const agentProfileSchema = agentSchema.omit({ id: true }).extend({
  isPublished: z.boolean(),
  /** `false` khi máy chủ chưa có kho ảnh. */
  canUploadPhoto: z.boolean(),
});
export type AgentProfile = z.infer<typeof agentProfileSchema>;
export const agentProfileResponseSchema = envelope(agentProfileSchema);

/** Luật các bang yêu cầu ghi số giấy phép khi quảng cáo, nên thiếu thì không đăng được. */
export const updateAgentProfileSchema = z
  .object({
    name: displayNameSchema,
    licenseNumber: z.string().trim().max(50),
    bio: z.string().trim().max(1000),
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
  /** Chính người đang xem: tự tắt ở trang tài khoản, cần mật khẩu. */
  isSelf: z.boolean(),
});
export type StaffMember = z.infer<typeof staffMemberSchema>;
export const staffPageSchema = z.object({
  data: z.array(staffMemberSchema),
  meta: cursorMetaSchema,
});

/** `locale` là ngôn ngữ của mail báo cho người bị gỡ. */
export const resetStaffMfaSchema = z.object({ locale: appLocaleSchema.default('en') });
export type ResetStaffMfaInput = z.infer<typeof resetStaffMfaSchema>;
