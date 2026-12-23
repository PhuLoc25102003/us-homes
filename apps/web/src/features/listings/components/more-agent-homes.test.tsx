import type { ListingCard } from '@homes/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { apiUrl, server } from '@/test/server';
import { MoreAgentHomes } from './more-agent-homes';

vi.mock('./listing-card', () => ({
  ListingCard: ({ listing }: { listing: ListingCard }) => <article>{listing.id}</article>,
}));

it('chỉ tải khi bấm, nối tiếp từng trang, hết nhà thì hết nút', async () => {
  const cursors: (string | null)[] = [];
  server.use(
    http.get(apiUrl('/listings'), ({ request }) => {
      const query = new URL(request.url).searchParams;
      const cursor = query.get('cursor');
      expect(query.get('agentId')).toBe('ann');
      cursors.push(cursor);
      return HttpResponse.json({
        data: [{ id: `home-${cursor}` }],
        meta: { nextCursor: cursor === 'p2' ? 'p3' : null, limit: 50 },
      });
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MoreAgentHomes agentId="ann" after="p2" />
    </QueryClientProvider>,
  );
  const button = screen.getByRole('button');
  expect(cursors).toEqual([]);

  await userEvent.click(button);
  expect(await screen.findByText('home-p2')).toBeVisible();
  await userEvent.click(screen.getByRole('button'));
  expect(await screen.findByText('home-p3')).toBeVisible();

  expect(cursors).toEqual(['p2', 'p3']);
  expect(screen.queryByRole('button')).toBeNull();
});
