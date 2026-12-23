import { argon2id, hash, verify } from 'argon2';

/** Mức OWASP khuyến nghị cho argon2id, phù hợp máy chủ ít RAM. */
const HASH_OPTIONS = {
  type: argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} satisfies Parameters<typeof hash>[1];

/** Better Auth mặc định dùng scrypt. Giữ argon2 để mật khẩu đã có vẫn đăng nhập được. */
export const passwordHash = {
  hash: (password: string) => hash(password, HASH_OPTIONS),
  verify: ({ hash: stored, password }: { hash: string; password: string }) =>
    verify(stored, password),
};
