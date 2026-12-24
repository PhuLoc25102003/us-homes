import { z } from 'zod';
import { assignedAgentSchema } from './agent';
import { envelope, fileFormatSchema } from './api';
import { appLocaleSchema, emailSchema } from './auth';
import { turnstileTokenSchema } from './bot-check';
import { isoDay } from './iso-day';
import { clockSchema, timeZoneSchema } from './open-house';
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
  /** Ngày cần gọi lại, dạng `2026-12-25`. */
  remindOn: z.iso.date().nullable(),
});
export type FollowUp = z.infer<typeof followUpSchema>;

export const updateFollowUpSchema = followUpSchema
  .partial()
  .refine(
    (value) => Object.values(value).some((field) => field !== undefined),
    'Nothing to change',
  );
export type UpdateFollowUpInput = z.infer<typeof updateFollowUpSchema>;
export const followUpResponseSchema = envelope(followUpSchema);

/** Khách mua đã xong ra sao. `bought` là mua căn của mình. */
export const LEAD_OUTCOMES = [
  'bought',
  'bought_elsewhere',
  'price',
  'financing',
  'stopped_looking',
  'no_reply',
  'other',
] as const;
export const leadOutcomeSchema = z.enum(LEAD_OUTCOMES);
export type LeadOutcome = z.infer<typeof leadOutcomeSchema>;

/** `null` khi tin chưa đóng hoặc chưa chọn. */
export const leadFollowUpSchema = followUpSchema.extend({ outcome: leadOutcomeSchema.nullable() });
export type LeadFollowUp = z.infer<typeof leadFollowUpSchema>;
export const updateLeadSchema = leadFollowUpSchema
  .partial()
  .refine((value) => Object.values(value).some((field) => field !== undefined), 'Nothing to change')
  .refine(({ status, outcome }) => !outcome || !status || status === 'closed', {
    path: ['outcome'],
    message: 'Only a closed client has a result',
  });
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
export const leadFollowUpResponseSchema = envelope(leadFollowUpSchema);

export const inboxQuerySchema = cursorPaginationSchema.extend({
  status: leadStatusSchema.optional(),
  /** Chỉ tin do người này phụ trách, hoặc `NOBODY`. */
  agentId: z.string().min(1).max(100).optional(),
  /** Chỉ khách chưa đóng đã tới ngày gọi lại, kể cả ngày đã qua. */
  due: z.literal('today').optional(),
});
export type InboxQuery = z.infer<typeof inboxQuerySchema>;

export const leadQuerySchema = inboxQuerySchema.extend({
  /** Mọi tin của cùng một khách với tin này: trùng email hoặc số điện thoại. */
  sameClientAs: z.string().min(1).max(100).optional(),
});
export type LeadQuery = z.infer<typeof leadQuerySchema>;

/** Gửi bằng POST: từ khoá là tên, email hay số điện thoại của khách, không để trên URL và trong log. */
export const inboxSearchSchema = inboxQuerySchema.extend({
  text: z.string().trim().min(1).max(100),
});
export type InboxSearch = z.infer<typeof inboxSearchSchema>;

/** Các buổi hẹn sắp tới. Tin đã đóng không có ở đây nên không lọc theo trạng thái. */
export const tourQuerySchema = inboxQuerySchema.omit({ status: true, due: true });
export type TourQuery = z.infer<typeof tourQuerySchema>;

/** Một file CSV chỉ có chừng này tin mới nhất. */
export const LEAD_EXPORT_LIMIT = 10_000;
/** Ngôn ngữ của tên cột. */
export const leadExportQuerySchema = z.object({
  locale: appLocaleSchema.default('en'),
  format: fileFormatSchema,
});
export type LeadExportQuery = z.infer<typeof leadExportQuerySchema>;

export const inboxCountsSchema = z.object({
  /** Tin chưa ai trả lời. */
  leads: z.number(),
  sellerRequests: z.number(),
  /** Đã tới ngày gọi lại. */
  dueLeads: z.number(),
  dueSellerRequests: z.number(),
});
export type InboxCounts = z.infer<typeof inboxCountsSchema>;
export const inboxCountsResponseSchema = envelope(inboxCountsSchema);

/** Trang Overview đếm khách mới trong chừng này tuần, và thời gian trả lời trong chừng này ngày. */
export const OVERVIEW_WEEKS = 12;
export const REPLY_TIME_DAYS = 30;
export const UPCOMING_TOUR_DAYS = 7;
/** Mỗi danh sách ở trang Overview chỉ nêu chừng này dòng, còn lại ở trang đầy đủ. */
export const OVERVIEW_ROWS = 5;
/** Kết quả của khách đóng trong chừng này ngày. */
export const RESULT_DAYS = 90;
/** Khách nhắn trong chừng này ngày đi được tới đâu. */
export const FUNNEL_DAYS = 90;

/** Chỉ có số đếm và tên nhân viên, không có dữ liệu của khách. */
export const overviewSchema = z.object({
  upcomingTours: z.number(),
  /** `null` khi chưa trả lời tin nào trong khoảng này. */
  medianReplyMinutes: z.number().nullable(),
  /** Nhiều khách trước. `null` là đóng mà chưa chọn kết quả. */
  results: z.array(z.object({ outcome: leadOutcomeSchema.nullable(), count: z.number() })),
  /** Khách mua nhắn trong `FUNNEL_DAYS` ngày: bao nhiêu người đã được trả lời, có giờ xem nhà, đã mua. */
  funnel: z.object({
    wrote: z.number(),
    answered: z.number(),
    toured: z.number(),
    bought: z.number(),
  }),
  /**
   * Đủ `OVERVIEW_WEEKS` tuần, cũ trước. `start` là thứ Hai, theo UTC. `views` là lượt xem trang của những
   * căn nhà trong phạm vi người gọi.
   */
  weeks: z.array(
    z.object({ start: z.string(), buyers: z.number(), sellers: z.number(), views: z.number() }),
  ),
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
    /** Ngôn ngữ khách đang xem, để mail chốt giờ viết đúng thứ tiếng đó. */
    locale: appLocaleSchema.default('en'),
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

/** Khách gọi điện hay tới văn phòng, nhân viên tự nhập. Không có bằng chứng đồng ý nên không nhắn SMS. */
export const addClientSchema = z
  .object({
    listingId: z.string().min(1).max(100),
    name: z.string().trim().min(1).max(100),
    email: emailSchema.optional(),
    phone: usPhoneSchema.optional(),
    note: followUpSchema.shape.note.default(''),
  })
  .refine((value) => value.email || value.phone, {
    path: ['phone'],
    message: 'Enter a phone number or an email',
  });
export type AddClientInput = z.infer<typeof addClientSchema>;

export const TOUR_REPLIES = ['waiting', 'accepted', 'declined'] as const;
export const tourReplySchema = z.enum(TOUR_REPLIES);
export type TourReply = z.infer<typeof tourReplySchema>;

/** Giờ xem nhà do agent chốt. Giờ hiện theo `timeZone` của nơi có nhà. */
export const tourSchema = z.object({
  startsAt: z.string(),
  timeZone: timeZoneSchema,
  /** `declined` là khách xin giờ khác, lý do nằm ở `replyNote`. */
  reply: tourReplySchema,
  replyNote: z.string(),
});
export type Tour = z.infer<typeof tourSchema>;

/** Agent chốt giờ trước tối đa chừng này ngày. */
export const MAX_SET_TOUR_DAYS = 90;
/** Ngày và giờ trên đồng hồ ở nơi có nhà. */
export const setTourSchema = z.object({
  date: z.iso.date(),
  time: clockSchema,
  timeZone: timeZoneSchema,
});
export type SetTourInput = z.infer<typeof setTourSchema>;

export const tourTokenSchema = z.object({ token: z.string().min(1).max(100) });
export type TourTokenInput = z.infer<typeof tourTokenSchema>;
/** Mã chỉ hiện một lần này. `emailed`: web đã gửi mail kèm link cho khách. */
export const tourSetResponseSchema = envelope(
  tourTokenSchema.extend({ emailed: z.boolean(), tour: tourSchema }),
);

export const answerTourSchema = z.object({
  reply: tourReplySchema.exclude(['waiting']),
  note: z.string().trim().max(500).default(''),
});
export type AnswerTourInput = z.infer<typeof answerTourSchema>;
export const replyTourSchema = tourTokenSchema.extend(answerTourSchema.shape);
export type ReplyTourInput = z.infer<typeof replyTourSchema>;

/** Số lời trả lời mới nhất đi kèm một tin. */
export const LEAD_REPLIES = 10;
export const replyLeadSchema = z.object({ message: z.string().trim().min(1).max(3000) });
export type ReplyLeadInput = z.infer<typeof replyLeadSchema>;
/** Lời trao đổi sau tin đầu: mail nhân viên gửi từ hộp thư, hoặc lời khách viết lại trên web. */
export const leadReplySchema = z.object({
  id: z.string(),
  fromClient: z.boolean(),
  /** `null` khi khách viết, hoặc tài khoản nhân viên không còn. */
  senderName: z.string().nullable(),
  message: z.string(),
  createdAt: z.string(),
});
export type LeadReply = z.infer<typeof leadReplySchema>;
export const leadReplyResponseSchema = envelope(leadReplySchema);
/** `emailed` là `false` khi mail không đi được; lời vẫn lưu vì khách có tài khoản, đọc được trên web. */
export const sentReplySchema = leadReplySchema.extend({ emailed: z.boolean() });
export type SentReply = z.infer<typeof sentReplySchema>;
export const sentReplyResponseSchema = envelope(sentReplySchema);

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
  /** Khách do nhân viên nhập có thể chỉ có số điện thoại. */
  email: z.string().nullable(),
  phone: z.string().nullable(),
  /** Đã đồng ý nhận cuộc gọi và tin nhắn (TCPA). */
  contactConsent: z.boolean(),
  message: z.string(),
  tourDate: z.string().nullable(),
  tourPart: tourPartSchema.nullable(),
  /** `null` khi chưa chốt giờ. */
  tour: tourSchema.nullable(),
  createdAt: z.string(),
  agent: assignedAgentSchema,
  /** Mới nhất trước, tối đa `LEAD_REPLIES`. */
  replies: z.array(leadReplySchema),
  replyCount: z.number(),
  ...leadFollowUpSchema.shape,
});
export type Lead = z.infer<typeof leadSchema>;

/**
 * Tin mình đã gửi, kèm các mail công ty đã trả lời về đúng địa chỉ này. Form không cần đăng nhập, có thể người khác gõ nhầm email, nên không kèm tên và số
 * điện thoại. Trạng thái và ghi chú là việc nội bộ của công ty.
 */
export const sentMessageSchema = leadSchema
  .pick({
    id: true,
    listing: true,
    message: true,
    tourDate: true,
    tourPart: true,
    tour: true,
    createdAt: true,
    replies: true,
    replyCount: true,
  })
  .extend({
    /** Người đang lo tin này. `null` khi chưa ai liên hệ, và họ không có trang giới thiệu công khai. */
    agentName: z.string().nullable(),
    brokerageName: z.string().nullable(),
    /** Lần gần nhất agent gửi vài căn nhà. Các căn đọc ở `/users/me/messages/:id/homes`. */
    lastHomes: z.object({ at: z.string(), count: z.number() }).nullable(),
  });
export type SentMessage = z.infer<typeof sentMessageSchema>;
export const sentMessagePageSchema = z.object({
  data: z.array(sentMessageSchema),
  meta: cursorMetaSchema,
});

/** Phần của một tin mà khách đổi được, để cập nhật tin đang mở. */
export const leadConversationSchema = leadSchema.pick({
  status: true,
  tourDate: true,
  tourPart: true,
  tour: true,
  replies: true,
  replyCount: true,
});
export type LeadConversation = z.infer<typeof leadConversationSchema>;
export const leadConversationResponseSchema = envelope(leadConversationSchema);

/** Khách ở đầu trang hồ sơ. */
export const clientSchema = leadSchema.pick({
  id: true,
  name: true,
  email: true,
  phone: true,
  listing: true,
});
export type Client = z.infer<typeof clientSchema>;
export const clientResponseSchema = envelope(clientSchema);

/** `agentName`: ai sẽ trả lời khách. `null` khi chưa rõ, hoặc người đó không đăng hồ sơ công khai. */
export const leadCreatedResponseSchema = envelope(
  z.object({ id: z.string(), agentName: z.string().nullable() }),
);
export const leadListResponseSchema = z.object({
  data: z.array(leadSchema),
  meta: cursorMetaSchema,
});

/** Ai có link cũng xem được, nên không có tên hay cách liên hệ của khách. */
export const tourInviteSchema = tourSchema.extend({
  listing: leadSchema.shape.listing,
  /** Người dẫn đi xem. `null` khi chưa có ai phụ trách. */
  agentName: z.string().nullable(),
});
export type TourInvite = z.infer<typeof tourInviteSchema>;
export const tourInviteResponseSchema = envelope(tourInviteSchema);
