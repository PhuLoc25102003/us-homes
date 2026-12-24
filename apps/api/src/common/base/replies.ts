import type { LeadReply } from '@homes/shared';

/** Cột cần đọc của một lời nhắn, cho cả `LeadReply` và `SellerReply`. */
export const REPLY_SELECT = {
  id: true,
  fromClient: true,
  message: true,
  createdAt: true,
  sender: { select: { displayName: true } },
} as const;

export interface ReplyRow {
  id: string;
  fromClient: boolean;
  message: string;
  createdAt: Date;
  sender: { displayName: string } | null;
}

export const toReply = ({ sender, createdAt, ...reply }: ReplyRow): LeadReply => ({
  ...reply,
  // Khách đã biết tên mình, còn hộp thư của công ty đã có tên khách trên tin.
  senderName: reply.fromClient ? null : (sender?.displayName ?? null),
  createdAt: createdAt.toISOString(),
});
