import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useImperativeHandle, type Ref } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useBotCheck } from './bot-check';

const { getToken, reset } = vi.hoisted(() => ({ getToken: vi.fn(), reset: vi.fn() }));

vi.mock('@/env', () => ({ env: { NEXT_PUBLIC_TURNSTILE_SITE_KEY: 'site-key' } }));
vi.mock('@/lib/theme', () => ({ currentTheme: () => 'light' }));
vi.mock('@marsidev/react-turnstile', () => ({
  Turnstile: function FakeTurnstile({ ref }: { ref: Ref<object> }) {
    useImperativeHandle(ref, () => ({ getResponsePromise: getToken, reset }));
    return <div data-testid="widget" />;
  },
}));

afterEach(() => vi.clearAllMocks());

function Harness({ isDirty, send }: { isDirty: boolean; send: (token?: string) => Promise<void> }) {
  const { botCheck, withBotToken } = useBotCheck(isDirty);
  return (
    <>
      {botCheck}
      <button onClick={() => void withBotToken(send).catch(() => undefined)} />
    </>
  );
}

const press = () => userEvent.click(screen.getByRole('button'));

describe('useBotCheck', () => {
  it('chưa điền form thì chưa tải widget', () => {
    render(<Harness isDirty={false} send={vi.fn()} />);
    expect(screen.queryByTestId('widget')).toBeNull();
  });

  it('gửi kèm token, rồi xin token mới kể cả khi gửi lỗi', async () => {
    getToken.mockResolvedValue('token');
    const send = vi.fn().mockRejectedValue(new Error('503'));
    render(<Harness isDirty send={send} />);
    await press();
    expect(send).toHaveBeenCalledWith('token');
    expect(reset).toHaveBeenCalledOnce();
  });

  it('không lấy được token thì vẫn gửi, để API quyết định', async () => {
    getToken.mockRejectedValue(new Error('Timeout'));
    const send = vi.fn().mockResolvedValue(undefined);
    render(<Harness isDirty send={send} />);
    await press();
    expect(send).toHaveBeenCalledWith(undefined);
  });
});
