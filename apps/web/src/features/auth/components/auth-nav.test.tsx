import type { AuthUser } from '@homes/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { authKeys } from '../queries';
import { AuthNav } from './auth-nav';

vi.mock('next/navigation', () => ({
  usePathname: () => '/account/settings',
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn() }),
}));

const user: AuthUser = {
  id: 'u1',
  email: 'ann@example.com',
  displayName: 'Ann Lee',
  role: 'BUYER',
};
const nav = (client: QueryClient) => (
  <QueryClientProvider client={client}>
    <AuthNav />
  </QueryClientProvider>
);

it('đã biết người dùng trước khi gắn xong thì vẫn khớp với HTML của server', async () => {
  const container = document.createElement('div');
  document.body.append(container);
  container.innerHTML = renderToString(nav(new QueryClient()));
  const client = new QueryClient();
  client.setQueryData(authKeys.me, user);
  const onRecoverableError = vi.fn();
  render(nav(client), { container, hydrate: true, onRecoverableError });
  await waitFor(() => expect(container.querySelector('button')).not.toBeNull());
  expect(onRecoverableError).not.toHaveBeenCalled();
});
