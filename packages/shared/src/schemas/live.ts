import { z } from 'zod';
import { envelope } from './api';

/** Đường WebSocket, cùng máy chủ với API. */
export const LIVE_PATH = '/api/v1/live';

/** Vé mở đường WebSocket, dùng trong nửa phút. Gửi trong tin đầu tiên, không đặt trên URL. */
export const liveTicketSchema = z.object({ ticket: z.string().max(1000) });
export const liveTicketResponseSchema = envelope(liveTicketSchema);

/**
 * `ready`: đã nhận vé. `changed`: có việc mới, web tự tải lại qua API. Không bao giờ kèm nội dung hay
 * thông tin khách, vì xem thông tin khách phải qua API có kiểm quyền. `leadId`: cuộc trò chuyện vừa
 * đổi, để trang đang mở nó chỉ tải lại đúng phần đó. `requestId`: như `leadId`, cho yêu cầu bán nhà.
 */
export const liveSignalSchema = z.object({
  type: z.enum(['ready', 'changed']),
  leadId: z.string().optional(),
  requestId: z.string().optional(),
});
export type LiveSignal = z.infer<typeof liveSignalSchema>;
