import type { SavedHome, Visit } from '@homes/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { apiUrl, server } from '@/test/server';
import { VisitNotes } from './visit-notes';

const HOME = {
  id: 'a',
  addressLine: '1 Main St',
  city: 'Austin',
  state: 'TX',
  priceUsd: 500_000,
  note: '',
  rating: null,
  checks: { yard: 'good' },
} as SavedHome;

/** `failures`: số lần lưu đầu tiên bị lỗi. */
function open(id: string, failures = 0) {
  const sent: Visit[] = [];
  let left = failures;
  server.use(
    http.get(apiUrl('/saved-homes'), () => HttpResponse.json({ data: [HOME] })),
    http.put(apiUrl('/saved-homes/a/visit'), async ({ request }) => {
      sent.push((await request.json()) as Visit);
      return new HttpResponse(null, { status: left-- > 0 ? 500 : 204 });
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <VisitNotes id={id} />
    </QueryClientProvider>,
  );
  return sent;
}
const mark = async (item: string, name: string) =>
  within(await screen.findByRole('group', { name: item })).getByRole('button', { name });

it('mỗi lần bấm gửi cả sổ, bấm lại là bỏ chọn', async () => {
  const sent = open('a');
  await userEvent.click(await mark('Water pressure', 'Problem'));
  await userEvent.click(screen.getByRole('radio', { name: '4' }));
  await userEvent.click(await mark('Yard and drainage', 'Good'));
  await waitFor(() => expect(sent).toHaveLength(3));
  expect(sent[0]).toEqual({ rating: null, checks: { yard: 'good', water: 'problem' } });
  expect(sent[2]).toEqual({ rating: 4, checks: { water: 'problem' } });
  expect(await screen.findByText('1 of 15 checked')).toBeVisible();
});

it('lưu hỏng thì giữ điều đã bấm và cho thử lại', async () => {
  const sent = open('a', 1);
  await userEvent.click(await mark('Kitchen', 'Good'));
  await userEvent.click(await screen.findByRole('button', { name: /try again/i }));
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[1]).toEqual(sent[0]);
  expect(await mark('Kitchen', 'Good')).toHaveAttribute('aria-pressed', 'true');
  expect(await screen.findByText('2 of 15 checked')).toBeVisible();
});

it('nhà không nằm trong danh sách đã lưu thì nói rõ', async () => {
  open('b');
  expect(await screen.findByText('This home is not in your saved homes')).toBeVisible();
});
