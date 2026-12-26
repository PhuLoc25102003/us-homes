import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { apiUrl, server } from '@/test/server';
import { SellerRequestForm } from './seller-request-form';

let sent: unknown[];
beforeEach(() => {
  sent = [];
});
const replyWith = (status: number) =>
  server.use(
    http.post(apiUrl('/seller-requests'), async ({ request }) => {
      sent.push(await request.json());
      return new HttpResponse(null, { status });
    }),
  );

const fillAndSend = async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SellerRequestForm />
    </QueryClientProvider>,
  );
  const [address, phone] = screen.getAllByRole('textbox');
  await userEvent.type(address!, '12 Main St, San Jose, CA');
  await userEvent.type(phone!, '(408) 555-0100');
  await userEvent.click(screen.getByRole('checkbox'));
  await userEvent.click(screen.getByRole('button'));
};

describe('SellerRequestForm', () => {
  it('chưa điền thì báo lỗi từng trường và không gửi', async () => {
    replyWith(202);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SellerRequestForm />
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(await screen.findAllByRole('alert')).toHaveLength(3);
    expect(sent).toEqual([]);
    // Con trỏ tới ô thiếu đầu tiên; điền xong thì ô đó rời danh sách còn thiếu.
    const [address, phone] = screen.getAllByRole('textbox');
    expect(address).toHaveFocus();
    const missing = within(screen.getByRole('group', { name: 'Still to complete:' }));
    await userEvent.type(address!, '12 Main St, San Jose, CA');
    expect(missing.queryByRole('button', { name: /^Home address/ })).not.toBeInTheDocument();
    await userEvent.click(missing.getByRole('button', { name: 'Phone number' }));
    expect(phone).toHaveFocus();
  });

  it('rời ô bắt buộc mà để trống thì báo ngay, chưa cần bấm gửi', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SellerRequestForm />
      </QueryClientProvider>,
    );
    expect(screen.getAllByRole('textbox')[0]).toBeRequired();
    await userEvent.click(screen.getAllByRole('textbox')[0]!);
    await userEvent.tab();
    expect(await screen.findAllByRole('alert')).toHaveLength(1);
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('gửi đúng câu đồng ý đang hiển thị, rồi báo đã nhận', async () => {
    replyWith(202);
    await fillAndSend();
    expect(await screen.findByRole('status')).toBeVisible();
    expect(sent).toEqual([
      {
        address: '12 Main St, San Jose, CA',
        phone: '+14085550100',
        contactConsent: true,
        consentText: expect.stringMatching(/.+/),
        locale: 'en',
      },
    ]);
  });

  it('lỗi thì giữ nguyên chữ đã nhập', async () => {
    replyWith(503);
    await fillAndSend();
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getAllByRole('textbox')[0]).toHaveValue('12 Main St, San Jose, CA');
  });
});
