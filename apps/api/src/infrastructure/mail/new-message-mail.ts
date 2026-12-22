import { escapeHtml } from './account-mails';
import type { Mail } from './mail.service';

export type NewMessage =
  /** `address` là địa chỉ nhà đang đăng, vốn công khai. */
  { kind: 'buyer'; address: string } | { kind: 'seller' };

/**
 * Báo nhân viên có tin mới. Không có tên, liên hệ, địa chỉ hay lời nhắn của khách: dữ liệu đó chỉ
 * xem được sau khi đăng nhập và có ghi nhật ký. Chưa lưu ngôn ngữ của nhân viên nên viết tiếng Anh.
 */
export function newMessageMail(to: string, message: NewMessage, url: string): Mail {
  const isBuyer = message.kind === 'buyer';
  const subject = isBuyer
    ? `New message about ${message.address}`
    : 'A homeowner asked for a price';
  const body = isBuyer
    ? `Someone contacted you about ${message.address}.`
    : 'A homeowner wants to know what their home could sell for.';
  const note = 'Their contact details are in your inbox. Log in to see them and reply.';
  return {
    to,
    subject,
    text: `${body}\n\n${note}\n\nOpen inbox: ${url}\n`,
    html: `<!doctype html><html lang="en"><body style="font-family:sans-serif;line-height:1.5"><p>${escapeHtml(body)}</p><p>${note}</p><p><a href="${escapeHtml(url)}">Open inbox</a></p></body></html>`,
  };
}
