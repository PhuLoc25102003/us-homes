import { beforeEach, expect, it } from 'vitest';
import { leaveHandoff, takeHandoff } from './email-handoff';

beforeEach(() => sessionStorage.clear());

it('đọc được đúng một lần', () => {
  leaveHandoff({ email: 'a@example.com', returnTo: '/homes?city=Austin' });
  expect(takeHandoff()).toEqual({ email: 'a@example.com', returnTo: '/homes?city=Austin' });
  expect(takeHandoff()).toBeNull();
  expect(sessionStorage).toHaveLength(0);
});

it.each(['https://evil.example', '//evil.example', '/\\\\evil.example', 'homes', ''])(
  'không quay về %j, vì không phải trang của web này',
  (returnTo) => {
    leaveHandoff({ email: 'a@example.com', returnTo });
    expect(takeHandoff()).toBeNull();
  },
);

it('dữ liệu hỏng thì coi như không có', () => {
  sessionStorage.setItem('auth-handoff', '{');
  expect(takeHandoff()).toBeNull();
});
