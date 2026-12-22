import type { AuthUser } from '@homes/shared';
import { z } from 'zod';

const ACCOUNTS_KEY = 'accounts';
const METHOD_KEY = 'auth-method';
const MAX_ACCOUNTS = 3;

const methodSchema = z.enum(['email', 'google', 'apple']);
type Method = z.infer<typeof methodSchema>;
const accountsSchema = z.array(
  z.object({ email: z.email(), name: z.string(), method: methodSchema }),
);
export type RememberedAccount = z.infer<typeof accountsSchema>[number];

/** Trình duyệt có thể chặn lưu trữ: khi đó coi như chưa nhớ ai. */
function attempt<T>(action: () => T, fallback: T): T {
  try {
    return action();
  } catch {
    return fallback;
  }
}

/** Cách đang dùng để vào. Google, Apple đưa trình duyệt đi nơi khác nên phải ghi lại trước. */
export const noteMethod = (method: Method) =>
  attempt(() => sessionStorage.setItem(METHOD_KEY, method), undefined);

/** Tài khoản từng đăng nhập trên máy này, gần nhất trước. Không có mật khẩu hay token. */
export const readAccounts = (): RememberedAccount[] =>
  attempt(() => accountsSchema.parse(JSON.parse(localStorage.getItem(ACCOUNTS_KEY) ?? '[]')), []);

const save = (accounts: RememberedAccount[]) =>
  attempt(() => localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts)), undefined);

export function rememberAccount({ email, displayName }: AuthUser): void {
  const accounts = readAccounts();
  const noted = methodSchema.safeParse(attempt(() => sessionStorage.getItem(METHOD_KEY), null));
  attempt(() => sessionStorage.removeItem(METHOD_KEY), undefined);
  const known = accounts.find((account) => account.email === email);
  const method = noted.data ?? known?.method ?? 'email';
  const others = accounts.filter((account) => account.email !== email);
  save([{ email, name: displayName, method }, ...others].slice(0, MAX_ACCOUNTS));
}

export function forgetAccount(email: string): RememberedAccount[] {
  const accounts = readAccounts().filter((account) => account.email !== email);
  save(accounts);
  return accounts;
}
