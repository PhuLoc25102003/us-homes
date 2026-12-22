import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserApi } from '@/lib/api/client';
import { SellerRequestForm } from './seller-request-form';

vi.mock('@/lib/api/client', () => ({ browserApi: { POST: vi.fn() } }));
const post = vi.mocked(browserApi.POST);
const reply = (status: number) => ({ response: { ok: status < 400, status } }) as never;

afterEach(() => vi.clearAllMocks());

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
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SellerRequestForm />
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(await screen.findAllByRole('alert')).toHaveLength(3);
    expect(post).not.toHaveBeenCalled();
  });

  it('gửi đúng câu đồng ý đang hiển thị, rồi báo đã nhận', async () => {
    post.mockResolvedValue(reply(202));
    await fillAndSend();
    expect(await screen.findByRole('status')).toBeVisible();
    expect(post).toHaveBeenCalledWith('/api/v1/seller-requests', {
      body: {
        address: '12 Main St, San Jose, CA',
        phone: '+14085550100',
        contactConsent: true,
        consentText: expect.stringMatching(/.+/),
      },
    });
  });

  it('lỗi thì giữ nguyên chữ đã nhập', async () => {
    post.mockResolvedValue(reply(503));
    await fillAndSend();
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getAllByRole('textbox')[0]).toHaveValue('12 Main St, San Jose, CA');
  });
});
