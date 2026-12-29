import { describe, expect, it } from 'vitest';
import { seedPassword } from '../prisma/seed-password';

const LOCAL = 'postgresql://homes:homes@localhost:5432/homes';
const REMOTE = 'postgresql://homes:secret@db.example.com/homes';

describe('seedPassword', () => {
  it('ở máy này thì dùng mật khẩu trong README', () => {
    expect(seedPassword({ DATABASE_URL: LOCAL })).toBe('Password-12345!');
    expect(seedPassword({ DATABASE_URL: LOCAL, SEED_PASSWORD: '' })).toBe('Password-12345!');
  });

  it('database ở nơi khác mà không có mật khẩu riêng thì dừng', () => {
    expect(() => seedPassword({ DATABASE_URL: REMOTE })).toThrow('SEED_PASSWORD');
    expect(() => seedPassword({ DATABASE_URL: `${REMOTE}?host=localhost` })).toThrow();
    expect(() => seedPassword({})).toThrow('SEED_PASSWORD');
  });

  it('nhận mật khẩu riêng, không nhận mật khẩu ngắn hoặc trùng với README', () => {
    const own = 'a-long-random-value';
    expect(seedPassword({ DATABASE_URL: REMOTE, SEED_PASSWORD: own })).toBe(own);
    for (const SEED_PASSWORD of ['short', 'Password-12345!']) {
      expect(() => seedPassword({ DATABASE_URL: REMOTE, SEED_PASSWORD })).toThrow();
    }
  });
});
