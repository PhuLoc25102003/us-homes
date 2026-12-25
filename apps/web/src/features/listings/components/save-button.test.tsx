import type { ListingCard } from '@homes/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Profiler } from 'react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthPromptProvider, useAuthPrompt } from '@/components/common/auth-prompt';
import { Toaster } from '@/components/ui/sonner';
import { apiUrl, server } from '@/test/server';
import { listingKeys } from '../queries';
import { SaveButton } from './save-button';

const home = (id: string) => ({ id, addressLine: id }) as ListingCard;
const [a, b] = [home('a'), home('b')];

const Prompt = () => <p>{useAuthPrompt().prompt?.reason}</p>;

let client: QueryClient;
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(['auth', 'me'], { id: 'me' });
});

describe('SaveButton', () => {
  it('lưu một nhà không render lại nút của nhà khác', async () => {
    server.use(http.get(apiUrl('/saved-homes'), () => HttpResponse.json({ data: [] })));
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

  it('khách chưa đăng nhập thì không hỏi máy chủ đã lưu nhà nào', async () => {
    const asked = vi.fn(() => HttpResponse.json({ error: {} }, { status: 401 }));
    server.use(http.get(apiUrl('/saved-homes'), asked));
    client.setQueryData(['auth', 'me'], null);
    render(
      <QueryClientProvider client={client}>
        <SaveButton listing={a} />
      </QueryClientProvider>,
    );
    expect(await screen.findByRole('button', { name: 'Save home' })).toBeVisible();
    expect(client.isFetching()).toBe(0);
    expect(asked).not.toHaveBeenCalled();
  });

  it('rời trang ngay sau khi bấm thì yêu cầu lưu vẫn được gửi xong', async () => {
    // Đọc ở `fetch`: msw tạo lại yêu cầu và làm mất `keepalive`.
    const send = vi.spyOn(globalThis, 'fetch');
    server.use(
      http.get(apiUrl('/saved-homes'), () => HttpResponse.json({ data: [] })),
      http.put(apiUrl('/saved-homes/a'), () => new HttpResponse(null, { status: 204 })),
    );
    render(
      <QueryClientProvider client={client}>
        <SaveButton listing={a} />
      </QueryClientProvider>,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Save home' }));
    const isSave = (request: unknown) => request instanceof Request && request.method === 'PUT';
    await waitFor(() => expect(send.mock.calls.some(([request]) => isSave(request))).toBe(true));
    const [request] = send.mock.calls.find(([request]) => isSave(request)) ?? [];
    expect(request).toHaveProperty('keepalive', true);
    send.mockRestore();
  });

  it('bỏ lưu nhà có ghi chú: bấm hoàn tác thì lưu lại nhà, ghi chú và sổ đi xem', async () => {
    const calls: string[] = [];
    let saved = [{ ...a, note: 'Loud street', rating: null, checks: { roof: 'good' } }];
    server.use(
      http.get(apiUrl('/saved-homes'), () => HttpResponse.json({ data: saved })),
      http.delete(apiUrl('/saved-homes/a'), () => {
        saved = [];
        return new HttpResponse(null, { status: 204 });
      }),
      http.put(apiUrl('/saved-homes/a'), () => {
        calls.push('save');
        return new HttpResponse(null, { status: 204 });
      }),
      http.put(apiUrl('/saved-homes/a/note'), async ({ request }) => {
        calls.push(((await request.json()) as { note: string }).note);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    server.use(
      http.put(apiUrl('/saved-homes/a/visit'), async ({ request }) => {
        calls.push(await request.text());
        return new HttpResponse(null, { status: 204 });
      }),
    );
    render(
      <QueryClientProvider client={client}>
        <SaveButton listing={a} />
        <Toaster />
      </QueryClientProvider>,
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Remove from saved' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() =>
      expect(calls).toEqual(['save', 'Loud street', '{"rating":null,"checks":{"roof":"good"}}']),
    );
  });

  it('khách bấm lưu: tim trở lại như cũ và hiện lời mời đăng nhập', async () => {
    server.use(http.all(apiUrl('/*'), () => new HttpResponse(null, { status: 401 })));
    render(
      <QueryClientProvider client={client}>
        <AuthPromptProvider>
          <SaveButton listing={a} />
          <Prompt />
        </AuthPromptProvider>
      </QueryClientProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Save home' }));

    expect(await screen.findByText('Log in to save homes.')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save home' })).toHaveAttribute(
        'aria-pressed',
        'false',
      ),
    );
  });
});
