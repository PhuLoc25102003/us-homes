import { createHash, randomBytes } from 'node:crypto';

/** Database chỉ giữ bản băm: đọc được database cũng không mở được link. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** Mã 256 bit cho một link riêng, kèm bản băm để lưu. */
export function createLinkToken() {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: hashToken(token) };
}
