import type { ListingCard } from '@homes/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Profiler } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster } from '@/components/ui/sonner';
import { browserApi } from '@/lib/api/client';
import { listingKeys } from '../queries';
import { SaveButton } from './save-button';

vi.mock('@/lib/api/client', () => ({
  browserApi: { GET: vi.fn(), PUT: vi.fn(), DELETE: vi.fn() },
}));

const home = (id: string) => ({ id, addressLine: id }) as ListingCard;
const [a, b] = [home('a'), home('b')];
const api = vi.mocked(browserApi);
const reply = (status: number, data?: unknown) =>
  ({ data, error: undefined, response: { ok: status < 400, status } }) as never;

let client: QueryClient;
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
});
afterEach(() => vi.clearAllMocks());

describe('SaveButton', () => {
  it('lưu một nhà không render lại nút của nhà khác', async () => {
    api.GET.mockResolvedValue(reply(200, { data: [] }));
    const renders = { a: 0, b: 0 };
    render(
      <QueryClientProvider client={client}>
        <Profiler id="a" onRender={() => (renders.a += 1)}>
          <SaveButton listing={a} />
        </Profiler>
        <Profiler id="b" onRender={() => (renders.b += 1)}>
          <SaveButton listing={b} />
        </Profiler>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(client.getQueryData(listingKeys.saved)).toEqual([]));
    const before = { ...renders };

    act(() => void client.setQueryData(listingKeys.saved, [a]));

    await waitFor(() => expect(renders.a).toBeGreaterThan(before.a));
    expect(renders.b).toBe(before.b);
  });

  it('khách bấm lưu: tim trở lại như cũ và hiện lời mời đăng nhập', async () => {
    api.GET.mockResolvedValue(reply(401));
    api.PUT.mockResolvedValue(reply(401));
    render(
      <QueryClientProvider client={client}>
        <SaveButton listing={a} />
        <Toaster />
      </QueryClientProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Save home' }));

    expect(await screen.findByText('Log in to save homes.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save home' })).toHaveAttribute(
        'aria-pressed',
        'false',
      ),
    );
  });
});
