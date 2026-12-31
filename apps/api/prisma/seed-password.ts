/** Mật khẩu này nằm trong README nên ai cũng biết: chỉ dùng cho database ở chính máy này. */
const LOCAL_PASSWORD = 'Password-12345!';
const MIN_LENGTH = 12;
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Mật khẩu của các tài khoản mẫu. Trong đó có tài khoản quản trị, nên database ở nơi khác phải có
 * `SEED_PASSWORD` riêng, thiếu thì dừng trước khi tạo tài khoản nào.
 */
export function seedPassword({
  SEED_PASSWORD,
  DATABASE_URL = '',
}: Partial<Record<'SEED_PASSWORD' | 'DATABASE_URL', string>>): string {
  if (SEED_PASSWORD) {
    if (SEED_PASSWORD.length >= MIN_LENGTH && SEED_PASSWORD !== LOCAL_PASSWORD) {
      return SEED_PASSWORD;
    }
    throw new Error(
      `SEED_PASSWORD phải có ít nhất ${MIN_LENGTH} ký tự và khác mật khẩu trong README`,
    );
  }
  if (URL.canParse(DATABASE_URL) && LOCAL_HOSTS.has(new URL(DATABASE_URL).hostname)) {
    return LOCAL_PASSWORD;
  }
  throw new Error('Database không ở máy này: đặt SEED_PASSWORD trước khi nạp dữ liệu mẫu');
}
