import type { SavedHome, Visit } from '@homes/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { expect, it } from 'vitest';
import { apiUrl, server } from '@/test/server';
import { HomeNotes } from './home-notes';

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

/** `failures`: số lần lưu sổ đầu tiên bị lỗi. */
async function open(home: SavedHome = HOME, failures = 0) {
  const visits: Visit[] = [];
  const notes: string[] = [];
  let left = failures;
  server.use(
    http.put(apiUrl('/saved-homes/a/visit'), async ({ request }) => {
      visits.push((await request.json()) as Visit);
      return new HttpResponse(null, { status: left-- > 0 ? 500 : 204 });
    }),
    http.put(apiUrl('/saved-homes/a/note'), async ({ request }) => {
      notes.push(((await request.json()) as { note: string }).note);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  render(
    <NuqsTestingAdapter hasMemory>
      <QueryClientProvider client={new QueryClient()}>
        <HomeNotes home={home} />
      </QueryClientProvider>
    </NuqsTestingAdapter>,
  );
  await userEvent.click(screen.getByRole('button'));
  await screen.findByRole('dialog', { name: 'Notes' });
  return { visits, notes };
}
const mark = (item: string, name: string) =>
  within(screen.getByRole('group', { name: item })).getByRole('button', { name });

it('mỗi lần bấm gửi cả sổ, bấm lại là bỏ chọn', async () => {
  const { visits } = await open();
  await userEvent.click(mark('Water pressure', 'Problem'));
  await userEvent.click(screen.getByRole('radio', { name: '4' }));
  await userEvent.click(mark('Yard and drainage', 'Good'));
  await waitFor(() => expect(visits).toHaveLength(3));
  expect(visits[0]).toEqual({ rating: null, checks: { yard: 'good', water: 'problem' } });
  expect(visits[2]).toEqual({ rating: 4, checks: { water: 'problem' } });
  expect(screen.getByText('1 of 15 checked')).toBeVisible();
});

it('lưu hỏng thì giữ điều đã bấm và cho thử lại', async () => {
  const { visits } = await open(HOME, 1);
  await userEvent.click(mark('Kitchen', 'Good'));
  await userEvent.click(await screen.findByRole('button', { name: /try again/i }));
  await waitFor(() => expect(visits).toHaveLength(2));
  expect(visits[1]).toEqual(visits[0]);
  expect(mark('Kitchen', 'Good')).toHaveAttribute('aria-pressed', 'true');
  expect(await screen.findByText(/^Saved/)).toBeVisible();
});

it('đóng hộp khi đang gõ dở thì ghi chú vẫn được lưu', async () => {
  const { notes } = await open();
  await userEvent.type(screen.getByLabelText('Your note'), 'Quiet street');
  await userEvent.click(screen.getByRole('button', { name: 'Done' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await waitFor(() => expect(notes).toEqual(['Quiet street']));
});

it('nút trên thẻ tóm tắt điểm, vấn đề và ghi chú', async () => {
  await open({ ...HOME, note: 'Loud', rating: 4, checks: { water: 'problem' } });
  await userEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(await screen.findByRole('button', { name: /4 of 5, 1 problem.*Loud/ })).toBeVisible();
});
