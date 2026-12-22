import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { apiUrl, server } from '@/test/server';
import { useLogin } from '../hooks';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

it.each([
  [401, 'INVALID_CREDENTIALS', 'login.error'],
  [403, 'EMAIL_NOT_VERIFIED', 'login.unverified'],
  [429, 'TOO_MANY_REQUESTS', 'login.tooMany'],
  [500, 'INTERNAL_ERROR', 'login.failed'],
])('lỗi %i %s báo bằng %s', async (status, code, key) => {
  server.use(
    http.post(apiUrl('/auth/login'), () =>
      HttpResponse.json(
        { error: { code, message: 'x', details: null, requestId: 'r' } },
        { status },
      ),
    ),
  );
  const { result } = renderHook(() => useLogin(), { wrapper });
  expect(result.current.errorKey).toBeNull();
  result.current.mutate({ email: 'a@example.com', password: 'secret' });
  await waitFor(() => expect(result.current.errorKey).toBe(key));
});
