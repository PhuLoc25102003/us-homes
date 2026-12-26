import { z } from 'zod';
import { assignedAgentSchema } from './agent';
import { envelope } from './api';
import { homeOfferSchema, homeSetSchema, receivedOpinionSchema } from './home-set';
import { answerTourSchema, leadSchema, leadStatusSchema, replyLeadSchema } from './lead';
import { cursorMetaSchema, cursorPaginationSchema } from './pagination';

/** Khách vãng lai mở cuộc trò chuyện bằng link trong mail trong chừng này ngày. */
export const CHAT_LINK_DAYS = 30;

/** Nhà mà một tin hỏi về. */
export const askedHomeSchema = leadSchema.shape.listing.extend({
  priceUsd: z.number(),
  coverPhotoUrl: z.string().nullable(),
});
export type AskedHome = z.infer<typeof askedHomeSchema>;

/** Một tin trong cuộc trò chuyện: khách hỏi một căn nhà. */
export const threadLeadSchema = leadSchema
  .pick({
    id: true,
    email: true,
    phone: true,
    contactConsent: true,
    tourDate: true,
    tourPart: true,
    tour: true,
    createdAt: true,
    status: true,
    outcome: true,
    note: true,
    remindOn: true,
  })
  .extend({ listing: askedHomeSchema });
export type ThreadLead = z.infer<typeof threadLeadSchema>;

/** Việc gần nhất trong cuộc trò chuyện, để tóm tắt một dòng. */
export const lastTurnSchema = z.object({
  fromClient: z.boolean(),
  message: z.string(),
  /** Số nhà vừa gửi. `null` khi là lời nhắn. */
  homes: z.number().nullable(),
});
export type LastTurn = z.infer<typeof lastTurnSchema>;

/** Mọi tin của một khách với một agent. */
export const threadSchema = z.object({
  id: z.string(),
  /** Tên ở tin mới nhất. */
  name: z.string(),
  /** Khách từng gửi hoặc viết lại lúc đang đăng nhập. */
  hasAccount: z.boolean(),
  /** Chỉ có khi công ty đã trả lời và khách cho xem. Trước đó API không trả ảnh, vì Fair Housing. */
  photoUrl: z.string().nullable(),
  /** `new` khi còn tin chờ trả lời, `closed` khi mọi tin đã đóng. */
  status: leadStatusSchema,
  /** Ngày gọi lại sớm nhất của những tin chưa đóng. */
  remindOn: z.string().nullable(),
  agent: assignedAgentSchema,
  lastAt: z.string(),
  last: lastTurnSchema,
  /** Khách có việc mới mà chính người gọi chưa mở xem. */
  isUnread: z.boolean(),
  /** Mới nhất trước. */
  leads: z.array(threadLeadSchema),
  /** Khách khác trùng số điện thoại. Có thể là người nhà nên không gộp, chỉ gợi ý. */
  samePhone: z.array(z.object({ id: z.string(), name: z.string() })),
});
export type Thread = z.infer<typeof threadSchema>;

/**
 * Phần đổi được của một cuộc đang mở, để hộp thư cập nhật khi có tín hiệu trực tiếp. Không có tên, email
 * hay số điện thoại, nên không tính là một lần xem khách.
 */
export const threadChangesSchema = threadSchema
  .pick({
    id: true,
    hasAccount: true,
    photoUrl: true,
    status: true,
    remindOn: true,
    lastAt: true,
    last: true,
    isUnread: true,
  })
  .extend({
    leads: z.array(
      threadLeadSchema.pick({
        id: true,
        tourDate: true,
        tourPart: true,
        tour: true,
        status: true,
        outcome: true,
        remindOn: true,
      }),
    ),
  });
export type ThreadChanges = z.infer<typeof threadChangesSchema>;
export const threadChangesResponseSchema = envelope(threadChangesSchema);

/** Trạng thái và ngày gọi lại của cả cuộc, tính từ các tin trong đó. */
export function threadState(
  leads: Pick<ThreadLead, 'status' | 'remindOn'>[],
): Pick<Thread, 'status' | 'remindOn'> {
  const open = leads.filter(({ status }) => status !== 'closed');
  const days = open.flatMap(({ remindOn }) => remindOn ?? []);
  return {
    status: open.some(({ status }) => status === 'new')
      ? 'new'
      : open.length > 0
        ? 'contacted'
        : 'closed',
    remindOn: days.sort()[0] ?? null,
  };
}

export const threadPageSchema = z.object({ data: z.array(threadSchema), meta: cursorMetaSchema });
export const threadResponseSchema = envelope(threadSchema);

const turnBase = z.object({
  id: z.string(),
  /** Tin mà lời này thuộc về. */
  leadId: z.string(),
  createdAt: z.string(),
  message: z.string(),
});
const askedTurnSchema = turnBase.extend({
  kind: z.literal('asked'),
  listing: askedHomeSchema,
  tourDate: leadSchema.shape.tourDate,
  tourPart: leadSchema.shape.tourPart,
  /** Gửi lúc chưa đăng nhập trong khi khách có tài khoản: ai cũng gõ được email của người khác. */
  isUnverified: z.boolean(),
});
const saidTurnSchema = turnBase.extend({
  kind: z.literal('said'),
  fromClient: z.boolean(),
  /** `null` khi khách viết, hoặc tài khoản nhân viên không còn. */
  senderName: z.string().nullable(),
});

/** Một mục trong dòng thời gian, bản cho nhân viên. */
export const turnSchema = z.discriminatedUnion('kind', [
  askedTurnSchema,
  saidTurnSchema.extend({
    /** Mail không đi được: khách chưa chắc đã đọc, agent gửi lại được. */
    isMailFailed: z.boolean(),
  }),
  turnBase.extend({
    kind: z.literal('homes'),
    senderName: z.string().nullable(),
    openedAt: z.string().nullable(),
    homes: homeSetSchema.shape.homes,
  }),
]);
export type Turn = z.infer<typeof turnSchema>;
/** Mới nhất trước. */
export const turnPageSchema = z.object({ data: z.array(turnSchema), meta: cursorMetaSchema });

/** Bản cho khách: không có trạng thái gửi mail hay lúc họ mở. */
export const clientTurnSchema = z.discriminatedUnion('kind', [
  askedTurnSchema.omit({ isUnverified: true }),
  saidTurnSchema,
  turnBase.extend({
    kind: z.literal('homes'),
    senderName: z.string().nullable(),
    homes: homeOfferSchema.shape.homes,
  }),
]);
export type ClientTurn = z.infer<typeof clientTurnSchema>;
export const clientTurnPageSchema = z.object({
  data: z.array(clientTurnSchema),
  meta: cursorMetaSchema,
});

/**
 * Cuộc trò chuyện nhìn từ phía khách. Form không cần đăng nhập, có thể người khác gõ nhầm email, nên không
 * kèm tên và số điện thoại. Trạng thái và ghi chú là việc nội bộ của công ty.
 */
export const clientThreadSchema = z.object({
  id: z.string(),
  /** `null` khi chưa ai liên hệ, và họ không có trang giới thiệu công khai. */
  agentName: z.string().nullable(),
  brokerageName: z.string().nullable(),
  lastAt: z.string(),
  last: lastTurnSchema,
  /** Mới nhất trước. */
  leads: z.array(
    threadLeadSchema.pick({
      id: true,
      listing: true,
      tourDate: true,
      tourPart: true,
      tour: true,
      createdAt: true,
    }),
  ),
});
export type ClientThread = z.infer<typeof clientThreadSchema>;
export const clientThreadPageSchema = z.object({
  data: z.array(clientThreadSchema),
  meta: cursorMetaSchema,
});
export const clientThreadResponseSchema = envelope(clientThreadSchema);

/** Khách vãng lai: mã trong link mail là quyền xem và viết. Gửi trong thân request, không nằm trên URL. */
export const chatTokenSchema = z.object({ token: z.string().min(1).max(1000) });
export type ChatTokenInput = z.infer<typeof chatTokenSchema>;
export const chatTurnsSchema = cursorPaginationSchema.extend(chatTokenSchema.shape);
export type ChatTurnsInput = z.infer<typeof chatTurnsSchema>;
const onLead = chatTokenSchema.extend({ leadId: z.string().min(1).max(100) });
export const chatReplySchema = onLead.extend(replyLeadSchema.shape);
export type ChatReplyInput = z.infer<typeof chatReplySchema>;
export const chatVisitSchema = onLead.extend(answerTourSchema.shape);
export type ChatVisitInput = z.infer<typeof chatVisitSchema>;
export const chatOpinionSchema = onLead.extend({
  setId: z.string().min(1).max(100),
  ...receivedOpinionSchema.shape,
});
export type ChatOpinionInput = z.infer<typeof chatOpinionSchema>;
