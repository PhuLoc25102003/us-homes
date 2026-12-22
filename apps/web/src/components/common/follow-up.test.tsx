import type { FollowUp as FollowUpData } from '@homes/shared';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { useFollowUp } from '@/lib/use-follow-up';
import { FollowUp } from './follow-up';

const KEY = ['messages'];
const item = { id: 'a', status: 'new' as const, note: '' };

function Harness({ send }: { send: (body: Partial<FollowUpData>) => Promise<void> }) {
  const { data } = useQuery({
    queryKey: [...KEY, 'all'],
    initialData: { pages: [{ data: [item] }], pageParams: [] },
    staleTime: Infinity,
    queryFn: () => Promise.reject(new Error('unused')),
  });
  const { status, note } = data.pages[0]?.data[0] ?? item;
  return (
    <FollowUp about="Ann" status={status} note={note} followUp={useFollowUp('a', KEY, send)} />
  );
}

const show = (send: (body: Partial<FollowUpData>) => Promise<void>) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Harness send={send} />
    </QueryClientProvider>,
  );

it('đổi trạng thái thấy ngay, lỗi thì trả lại như cũ', async () => {
  let fail = () => {};
  show(() => new Promise((_resolve, reject) => (fail = () => reject(new Error('offline')))));
  await userEvent.click(screen.getByRole('radio', { name: 'Contacted' }));
  await waitFor(() => expect(screen.getByRole('radio', { name: 'Contacted' })).toBeChecked());
  fail();
  await waitFor(() => expect(screen.getByRole('radio', { name: 'New' })).toBeChecked());
});

it('lưu ghi chú rồi đóng ô nhập; huỷ thì không gửi gì', async () => {
  const sent: Partial<FollowUpData>[] = [];
  show((body) => Promise.resolve(void sent.push(body)));
  await userEvent.click(screen.getByRole('button', { name: 'Add note about Ann' }));
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await userEvent.click(screen.getByRole('button', { name: 'Add note about Ann' }));
  await userEvent.type(screen.getByRole('textbox'), ' Call Monday ');
  await userEvent.click(screen.getByRole('button', { name: 'Save note' }));
  expect(await screen.findByText('Call Monday')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument());
  expect(sent).toEqual([{ note: 'Call Monday' }]);
});
