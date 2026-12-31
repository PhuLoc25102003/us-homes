import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { AuthPromptProvider, useAuthPrompt } from '@/components/common/auth-prompt';
import { AuthDialog } from './auth-dialog';

vi.mock('next/navigation', () => ({
  usePathname: () => '/homes',
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn() }),
}));

function SaveButton() {
  const { setPrompt } = useAuthPrompt();
  return (
    <button type="button" onClick={() => setPrompt({ mode: 'login', reason: 'To save homes.' })}>
      Save
    </button>
  );
}

const open = async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthPromptProvider>
        <SaveButton />
        <AuthDialog providers={['google']} />
      </AuthPromptProvider>
    </QueryClientProvider>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
};

beforeEach(() => {
  localStorage.clear();
  // Máy có chuột: hộp được phép đưa con trỏ vào ô nhập.
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
});

it('mở là có tiêu đề ngay, form tới sau thì con trỏ vào ô email, đóng thì về nút đã mở', async () => {
  await open();
  const dialog = screen.getByRole('dialog', { name: 'Log in' });
  expect(dialog).toHaveAccessibleDescription('To save homes.');
  const email = await screen.findByLabelText('Email');
  await waitFor(() => expect(email).toHaveFocus());

  await userEvent.click(screen.getByRole('button', { name: 'Sign up' }));
  expect(screen.getByRole('dialog', { name: 'Sign up' })).toBeVisible();

  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();

  // Lần sau form đã có sẵn: con trỏ vẫn phải vào và ra đúng chỗ.
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.getByLabelText('Email')).toHaveFocus());
  await userEvent.keyboard('{Escape}');
  expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
});

it('máy đã có tài khoản thì mời chọn, bỏ hết thì về ô email', async () => {
  localStorage.setItem(
    'accounts',
    JSON.stringify([{ email: 'ann@example.com', name: 'Ann Lee', method: 'email' }]),
  );
  await open();
  expect(await screen.findByText('ann@example.com')).toBeVisible();
  expect(screen.getByRole('dialog', { name: 'Welcome back' })).toBeVisible();
  await userEvent.click(
    screen.getByRole('button', { name: 'Remove ann@example.com from this device' }),
  );
  expect(screen.getByRole('dialog', { name: 'Log in' })).toBeVisible();
  expect(screen.getByLabelText('Email')).toBeVisible();
});
