import type { AuthUser } from '@homes/shared';
import { beforeEach, expect, it } from 'vitest';
import { forgetAccount, noteMethod, readAccounts, rememberAccount } from './remembered-accounts';

const user = (name: string): AuthUser => ({
  id: name,
  email: `${name}@example.com`,
  displayName: name,
  role: 'BUYER',
});
const names = () => readAccounts().map(({ name }) => name);

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

it('gần nhất trước, không trùng, tối đa ba', () => {
  ['a', 'b', 'c', 'a', 'd'].forEach((name) => rememberAccount(user(name)));
  expect(names()).toEqual(['d', 'a', 'c']);
});

it('nhớ cách đã dùng để vào cho tới khi vào bằng cách khác', () => {
  noteMethod('google');
  rememberAccount(user('a'));
  rememberAccount(user('a'));
  expect(readAccounts()[0]?.method).toBe('google');
  noteMethod('email');
  rememberAccount(user('a'));
  expect(readAccounts()[0]?.method).toBe('email');
});

it('chỉ lưu tên, email và cách vào', () => {
  rememberAccount(user('a'));
  expect(JSON.parse(localStorage.getItem('accounts') ?? '')).toEqual([
    { email: 'a@example.com', name: 'a', method: 'email' },
  ]);
});

it('quên được từng tài khoản', () => {
  ['a', 'b'].forEach((name) => rememberAccount(user(name)));
  expect(forgetAccount('b@example.com')).toHaveLength(1);
  expect(names()).toEqual(['a']);
});

it('dữ liệu hỏng thì coi như chưa nhớ ai', () => {
  localStorage.setItem('accounts', '[{"email":"x"}]');
  expect(readAccounts()).toEqual([]);
});
