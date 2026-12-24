import type { CreateLeadInput } from '@homes/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { apiUrl, server } from '@/test/server';
import { ContactAgentForm } from './contact-agent-form';

function show({ me = null as object | null, form = <ContactAgentForm listingId="home" /> } = {}) {
  const sent: CreateLeadInput[] = [];
  server.use(
    http.post(apiUrl('/leads'), async ({ request }) => {
      sent.push((await request.json()) as CreateLeadInput);
      return HttpResponse.json({ data: { id: 'lead' } }, { status: 202 });
    }),
  );
  const client = new QueryClient();
  client.setQueryData(['auth', 'me'], me);
  render(<QueryClientProvider client={client}>{form}</QueryClientProvider>);
  return sent;
}
const fill = async () => {
  await userEvent.type(screen.getByLabelText('Your name'), 'Ann');
  await userEvent.type(screen.getByLabelText('Email'), 'ann@example.com');
};
const submit = () => userEvent.click(screen.getByRole('button', { name: 'Send message' }));

it('hẹn xem nhà gửi ngày và buổi đã chọn', async () => {
  const sent = show();
  await fill();
  await userEvent.click(screen.getByRole('checkbox', { name: 'I want to see this home' }));
  await userEvent.click(screen.getByRole('radio', { name: 'Evening' }));
  await submit();
  await screen.findByRole('status');
  expect(sent[0]).toMatchObject({
    tourDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    tourPart: 'evening',
  });
});

it('số điện thoại không bắt buộc, kể cả khi gõ rồi xoá', async () => {
  const sent = show();
  await fill();
  const phone = screen.getByLabelText('Phone (optional)');
  await userEvent.type(phone, '408');
  await submit();
  expect(await screen.findByText('Enter a 10-digit US phone number.')).toBeInTheDocument();
  await userEvent.clear(phone);
  await submit();
  await screen.findByRole('status');
  expect(sent[0]).not.toHaveProperty('phone');
});

it('bỏ chọn hẹn xem nhà thì không gửi ngày', async () => {
  const sent = show();
  await fill();
  const want = screen.getByRole('checkbox', { name: 'I want to see this home' });
  await userEvent.click(want);
  await userEvent.click(want);
  await submit();
  await screen.findByRole('status');
  expect(sent[0]).not.toHaveProperty('tourDate');
  expect(sent[0]).not.toHaveProperty('tourPart');
});

it('xoá trống ngày thì báo lỗi, không gửi', async () => {
  const sent = show();
  await fill();
  await userEvent.click(screen.getByRole('checkbox', { name: 'I want to see this home' }));
  await userEvent.clear(screen.getByLabelText('Day'));
  await submit();
  expect(await screen.findByText(/^Choose a day/)).toBeInTheDocument();
  expect(sent).toEqual([]);
});

it('có số điện thoại thì phải đồng ý, đồng ý rồi thì gửi được kèm nguyên văn câu đã tick', async () => {
  const sent = show();
  await fill();
  await userEvent.type(screen.getByLabelText('Phone (optional)'), '(408) 555-0100');
  await submit();
  expect(await screen.findByText(/^Check this box/)).toBeInTheDocument();
  expect(sent).toEqual([]);

  const consent = screen.getByRole('checkbox', { name: /^I agree to be contacted/ });
  await userEvent.click(consent);
  await submit();
  await screen.findByRole('status');
  expect(sent[0]).toMatchObject({
    phone: '+14085550100',
    contactConsent: true,
    consentText: expect.stringMatching(/^I agree to be contacted/),
  });
});

it('không tick thì không gửi câu đồng ý', async () => {
  const sent = show();
  await fill();
  await submit();
  await screen.findByRole('status');
  expect(sent[0]).toMatchObject({ contactConsent: false });
  expect(sent[0]).not.toHaveProperty('consentText');
});

it('đã đăng nhập thì có sẵn tên và email, gửi xong có đường tới cuộc trò chuyện', async () => {
  const sent = show({ me: { role: 'BUYER', displayName: 'Ann Lee', email: 'ann@example.com' } });
  expect(screen.getByLabelText('Your name')).toHaveValue('Ann Lee');
  await submit();
  expect(await screen.findByRole('link', { name: 'Open the conversation' })).toHaveAttribute(
    'href',
    expect.stringContaining('/account/messages?message=lead'),
  );
  expect(sent[0]).toMatchObject({ name: 'Ann Lee', email: 'ann@example.com' });
});

it('mở từ trang agent có nhiều nhà thì phải chọn căn muốn hỏi', async () => {
  const homes = [
    { value: 'one', label: '1 Main St' },
    { value: 'two', label: '2 Main St' },
  ];
  const sent = show({ form: <ContactAgentForm homes={homes} /> });
  await fill();
  await submit();
  expect(await screen.findByText('Choose the home you are asking about.')).toBeInTheDocument();
  expect(sent).toEqual([]);
});
