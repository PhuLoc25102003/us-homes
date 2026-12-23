import { z } from 'zod';
import { assignedAgentSchema } from './agent';
import { envelope } from './api';
import { appLocaleSchema, emailSchema } from './auth';
import { turnstileTokenSchema } from './bot-check';
import { cursorMetaSchema, cursorPaginationSchema } from './pagination';

/** Chuẩn hoá số điện thoại Mỹ về dạng +1XXXXXXXXXX, chỉ nhận 10 chữ số (hoặc 1 + 10). */
export const usPhoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[^\d]/g, ''))
  .pipe(z.string().regex(/^1?\d{10}$/, 'Enter a valid US phone number'))
  .transform((digits) => `+1${digits.slice(-10)}`);

export const LEAD_STATUSES = ['new', 'contacted', 'closed'] as const;
export const leadStatusSchema = z.enum(LEAD_STATUSES);
export type LeadStatus = z.infer<typeof leadStatusSchema>;

/** Phần theo dõi của công ty trên một tin, dùng cho cả khách mua và chủ nhà. */
export const followUpSchema = z.object({
  status: leadStatusSchema,
  /** Ghi chú nội bộ, khách không thấy. */
  note: z.string().trim().max(1000),
});
export type FollowUp = z.infer<typeof followUpSchema>;

export const updateFollowUpSchema = followUpSchema
  .partial()
  .refine((value) => value.status !== undefined || value.note !== undefined, 'Nothing to change');
export type UpdateFollowUpInput = z.infer<typeof updateFollowUpSchema>;
export const followUpResponseSchema = envelope(followUpSchema);

export const inboxQuerySchema = cursorPaginationSchema.extend({
  status: leadStatusSchema.optional(),
  /** Chỉ tin do người này phụ trách, hoặc `NOBODY`. */
  agentId: z.string().min(1).max(100).optional(),
});
export type InboxQuery = z.infer<typeof inboxQuerySchema>;

/** Gửi bằng POST: từ khoá là tên, email hay số điện thoại của khách, không để trên URL và trong log. */
export const inboxSearchSchema = inboxQuerySchema.extend({
  text: z.string().trim().min(1).max(100),
});
export type InboxSearch = z.infer<typeof inboxSearchSchema>;

/** Các buổi hẹn sắp tới. Tin đã đóng không có ở đây nên không lọc theo trạng thái. */
export const tourQuerySchema = inboxQuerySchema.omit({ status: true });
export type TourQuery = z.infer<typeof tourQuerySchema>;

/** Một file CSV chỉ có chừng này tin mới nhất. */
export const LEAD_EXPORT_LIMIT = 10_000;
/** Ngôn ngữ của tên cột. */
export const leadExportQuerySchema = z.object({ locale: appLocaleSchema.default('en') });
export type LeadExportQuery = z.infer<typeof leadExportQuerySchema>;

/** Số tin chưa ai trả lời. */
export const inboxCountsSchema = z.object({ leads: z.number(), sellerRequests: z.number() });
export type InboxCounts = z.infer<typeof inboxCountsSchema>;
export const inboxCountsResponseSchema = envelope(inboxCountsSchema);

/** Trang Overview đếm khách mới trong chừng này tuần, và thời gian trả lời trong chừng này ngày. */
export const OVERVIEW_WEEKS = 12;
export const REPLY_TIME_DAYS = 30;
export const UPCOMING_TOUR_DAYS = 7;
/** Mỗi danh sách ở trang Overview chỉ nêu chừng này dòng, còn lại ở trang đầy đủ. */
export const OVERVIEW_ROWS = 5;

/** Chỉ có số đếm và tên nhân viên, không có dữ liệu của khách. */
export const overviewSchema = z.object({
  upcomingTours: z.number(),
  /** `null` khi chưa trả lời tin nào trong khoảng này. */
  medianReplyMinutes: z.number().nullable(),
  /** Đủ `OVERVIEW_WEEKS` tuần, cũ trước. `start` là thứ Hai, theo UTC. */
  weeks: z.array(z.object({ start: z.string(), buyers: z.number(), sellers: z.number() })),
  /**
   * Khách đang mở của từng người. Khách chưa có ai phụ trách đứng đầu, rồi tới người nhiều khách chờ
   * nhất. `null` khi người gọi không phải quản lý.
   */
  agents: z
    .object({
      count: z.number(),
      top: z.array(
        z.object({
          /** `null` là khách chưa có ai phụ trách. */
          person: assignedAgentSchema,
          waiting: z.number(),
          contacted: z.number(),
        }),
      ),
    })
    .nullable(),
});
export type Overview = z.infer<typeof overviewSchema>;
export const overviewResponseSchema = envelope(overviewSchema);

export const TOUR_PARTS = ['morning', 'afternoon', 'evening'] as const;
export const tourPartSchema = z.enum(TOUR_PARTS);
export type TourPart = z.infer<typeof tourPartSchema>;
export const MAX_TOUR_DAYS = 30;

const DAY_MS = 86_400_000;
/** Ngày dạng `2026-12-25`, cách ngày của `from` một số ngày, tính theo UTC. */
export const isoDay = (offset: number, from = new Date()) =>
  new Date(from.getTime() + offset * DAY_MS).toISOString().slice(0, 10);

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
    /**
     * Ngày muốn tới xem. Nới một ngày ở hai đầu vì ngày của khách có thể lệch với UTC; web chỉ cho
     * chọn từ ngày mai tới `MAX_TOUR_DAYS` ngày tới.
     */
    tourDate: z.iso
      .date()
      .refine((day) => day >= isoDay(-1) && day <= isoDay(MAX_TOUR_DAYS + 1), 'Choose another day')
      .optional(),
    tourPart: tourPartSchema.optional(),
    turnstileToken: turnstileTokenSchema,
  })
  .refine((value) => (value.tourDate === undefined) === (value.tourPart === undefined), {
    path: ['tourDate'],
    message: 'Choose both a day and a time of day',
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
  tourDate: z.string().nullable(),
  tourPart: tourPartSchema.nullable(),
  createdAt: z.string(),
  agent: assignedAgentSchema,
  ...followUpSchema.shape,
});
export type Lead = z.infer<typeof leadSchema>;

/**
 * Tin mình đã gửi. Form không cần đăng nhập, có thể người khác gõ nhầm email, nên không kèm tên và số
 * điện thoại. Trạng thái và ghi chú là việc nội bộ của công ty.
 */
export const sentMessageSchema = leadSchema.pick({
  id: true,
  listing: true,
  message: true,
  tourDate: true,
  tourPart: true,
  createdAt: true,
});
export type SentMessage = z.infer<typeof sentMessageSchema>;
export const sentMessagePageSchema = z.object({
  data: z.array(sentMessageSchema),
  meta: cursorMetaSchema,
});

export const leadCreatedResponseSchema = envelope(z.object({ id: z.string() }));
export const leadListResponseSchema = z.object({
  data: z.array(leadSchema),
  meta: cursorMetaSchema,
});
