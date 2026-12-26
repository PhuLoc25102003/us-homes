import type { InboxCounts } from '@homes/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { inboxCountsKey } from '@/lib/api/account-key';
import { apiUrl, server } from '@/test/server';
import { NewMail } from './new-mail';

it('chỉ báo khi số tin tăng, bấm thì tải lại và hết báo', async () => {
  const counts: InboxCounts = {
    leads: 0,
    sellerRequests: 0,
    unreadLeads: 2,
    unreadSellerRequests: 0,
    dueLeads: 0,
    dueSellerRequests: 0,
  };
  server.use(http.get(apiUrl('/leads/counts'), () => HttpResponse.json({ data: counts })));
  const client = new QueryClient();
  const reload = vi.spyOn(client, 'invalidateQueries');
  render(
    <QueryClientProvider client={client}>
      <NewMail of="unreadLeads" listsKey={['list']} />
    </QueryClientProvider>,
  );
  const poll = (unread: number) => {
    counts.unreadLeads = unread;
    return act(() => client.refetchQueries({ queryKey: inboxCountsKey }));
  };
  const button = () => screen.queryByRole('button', { name: 'New messages. Show them' });
  await poll(2);
  await poll(1);
  expect(button()).toBeNull();
  await poll(2);
  await userEvent.click(await screen.findByRole('button', { name: 'New messages. Show them' }));
  expect(reload).toHaveBeenCalledWith({ queryKey: ['list'] });
  expect(button()).toBeNull();
});
