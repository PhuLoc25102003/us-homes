import { escapeHtml } from './account-mails';
import type { Mail } from './mail.service';

export type NewMessage =
  /** `address` là địa chỉ nhà đang đăng, vốn công khai. */
  | { kind: 'buyer'; address: string; wantsTour: boolean }
  | { kind: 'tour'; address: string; accepted: boolean }
  /** Khách viết tiếp trong tin cũ. */
  | { kind: 'reply'; leadId: string; address: string }
  | { kind: 'homes'; leadId: string }
  | { kind: 'seller' }
  /** Chủ nhà viết tiếp trong yêu cầu bán. */
  | { kind: 'seller-reply'; requestId: string }
  /** Được đồng nghiệp chọn trực thay. Ngày dạng `2026-12-25`. */
  | { kind: 'cover'; name: string; from: string | null; until: string };

const CLIENT_NOTE = 'Their contact details are in your inbox. Log in to see them and reply.';
const COVER_NOTE =
  'New clients for their homes come to you, and you can see the clients they already have until they are back.';

function describe(message: NewMessage): { subject: string; body: string } {
  if (message.kind === 'seller') {
    return {
      subject: 'A homeowner asked for a price',
      body: 'A homeowner wants to know what their home could sell for.',
    };
  }
  if (message.kind === 'seller-reply') {
    return {
      subject: 'A homeowner wrote back',
      body: 'A homeowner who wants to sell sent you another message.',
    };
  }
  if (message.kind === 'cover') {
    const { name, from, until } = message;
    return {
      subject: `You are covering for ${name}`,
      body: `${name} is off ${from ? `from ${from} ` : ''}until ${until} and you are covering for them.`,
    };
  }
  if (message.kind === 'homes') {
    return {
      subject: 'Your client looked at the homes you sent',
      body: 'Your client started to say which of the homes you sent they like.',
    };
  }
  const { address } = message;
  if (message.kind === 'reply') {
    return {
      subject: `Your client wrote back about ${address}`,
      body: `Your client sent you another message about ${address}.`,
    };
  }
  if (message.kind === 'tour') {
    return message.accepted
      ? {
          subject: `Visit confirmed for ${address}`,
          body: `Your client confirmed the visit to ${address}.`,
        }
      : {
          subject: `New time needed for ${address}`,
          body: `Your client cannot make the visit to ${address} and asked for another time.`,
        };
  }
  return message.wantsTour
    ? { subject: `Visit request for ${address}`, body: `Someone wants to see ${address}.` }
    : { subject: `New message about ${address}`, body: `Someone contacted you about ${address}.` };
}

/**
 * Báo nhân viên có tin mới. Không có tên, liên hệ, địa chỉ hay lời nhắn của khách: dữ liệu đó chỉ
 * xem được sau khi đăng nhập và có ghi nhật ký. Chưa lưu ngôn ngữ của nhân viên nên viết tiếng Anh.
 */
export function newMessageMail(to: string, message: NewMessage, url: string): Mail {
  const { subject, body } = describe(message);
  const note = message.kind === 'cover' ? COVER_NOTE : CLIENT_NOTE;
  return {
    to,
    subject,
    text: `${body}\n\n${note}\n\nOpen inbox: ${url}\n`,
    html: `<!doctype html><html lang="en"><body style="font-family:sans-serif;line-height:1.5"><p>${escapeHtml(body)}</p><p>${note}</p><p><a href="${escapeHtml(url)}">Open inbox</a></p></body></html>`,
  };
}
