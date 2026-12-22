import { z } from 'zod';
import { envelope } from './api';
import { emailSchema } from './auth';
import { cursorMetaSchema } from './pagination';

/** Chuẩn hoá số điện thoại Mỹ về dạng +1XXXXXXXXXX, chỉ nhận 10 chữ số (hoặc 1 + 10). */
export const usPhoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[^\d]/g, ''))
  .pipe(z.string().regex(/^1?\d{10}$/, 'Enter a valid US phone number'))
  .transform((digits) => `+1${digits.slice(-10)}`);

/**
 * Lead gửi cho agent. TCPA: gọi hoặc nhắn SMS cần đồng ý rõ ràng, nên lưu nguyên văn checkbox
 * (`consentText`) và thời điểm, IP do API ghi (không tin client).
 */
export const createLeadSchema = z
  .object({
    listingId: z.string().min(1),
    name: z.string().trim().min(1).max(100),
    email: emailSchema,
    phone: usPhoneSchema.optional(),
    message: z.string().trim().max(2000).default(''),
    /** Đồng ý được liên hệ. Có số điện thoại thì bắt buộc. */
    contactConsent: z.boolean().default(false),
    /** Nguyên văn câu người dùng đã tick, lưu làm bằng chứng. */
    consentText: z.string().trim().max(1000).optional(),
    /** Chống bot: token Cloudflare Turnstile (chưa bật, xem docs/07-progress.md). */
    turnstileToken: z.string().max(2048).optional(),
  })
  .refine((value) => !value.phone || (value.contactConsent && value.consentText), {
    path: ['contactConsent'],
    message: 'Consent is required to be contacted by phone or text',
  });
export type CreateLeadInput = z.infer<typeof createLeadSchema>;

export const leadSchema = z.object({
  id: z.string(),
  listing: z.object({
    id: z.string(),
    addressLine: z.string(),
    city: z.string(),
    state: z.string(),
    postalCode: z.string(),
    /** Nhà đã gỡ: vẫn đọc được lead nhưng không còn trang để mở. */
    isRemoved: z.boolean(),
  }),
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  message: z.string(),
  createdAt: z.string(),
});
export type Lead = z.infer<typeof leadSchema>;

export const leadCreatedResponseSchema = envelope(z.object({ id: z.string() }));
export const leadListResponseSchema = z.object({
  data: z.array(leadSchema),
  meta: cursorMetaSchema,
});
