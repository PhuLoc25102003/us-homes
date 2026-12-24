import { z } from 'zod';
import { envelope } from './api';
import { TOUR_PARTS } from './lead';
import { listingDetailSchema } from './listing';

/** Số buổi hẹn sắp tới liệt kê ra; nhiều hơn thì chỉ nói còn bao nhiêu. */
export const REPORT_TOURS = 5;

/** `null` khi chưa chia sẻ. Mã không đọc lại được, vì chỉ giữ bản đã băm. */
export const reportLinkResponseSchema = envelope(z.object({ createdAt: z.string() }).nullable());

export const reportTokenSchema = z.object({ token: z.string().min(1).max(100) });
export type ReportTokenInput = z.infer<typeof reportTokenSchema>;

/** Mã chỉ hiện một lần này. Web tự ghép thành link. */
export const reportLinkCreatedResponseSchema = envelope(reportTokenSchema);

/** Ai có link cũng xem được, nên chỉ có con số: không tên, không nội dung tin của người mua. */
export const homeReportSchema = z.object({
  home: listingDetailSchema,
  /** Lượt mở trang nhà. Mỗi người mỗi lần mở trình duyệt tính một lượt, không tính nhân viên. */
  viewCount: z.number(),
  savedCount: z.number(),
  messageCount: z.number(),
  /** Số tin có xin đến xem, đã nằm trong `messageCount`. */
  tourCount: z.number(),
  /** Cũ trước, `start` là thứ Hai. */
  weeks: z.array(
    z.object({ start: z.string(), saved: z.number(), messages: z.number(), views: z.number() }),
  ),
  tours: z.object({
    count: z.number(),
    /** Gần nhất trước, tối đa `REPORT_TOURS`. */
    next: z.array(z.object({ date: z.string(), part: z.enum(TOUR_PARTS).nullable() })),
  }),
});
export type HomeReport = z.infer<typeof homeReportSchema>;

export const homeReportResponseSchema = envelope(homeReportSchema);
