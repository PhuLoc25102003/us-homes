import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HttpError } from '@/lib/api/http-error';
import { AccountError } from './account-error';

const replace = vi.fn();
vi.mock('next/navigation', async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ replace }),
}));

describe('AccountError', () => {
  it('nhân viên chưa bật xác thực hai lớp được chỉ tới trang cài đặt', () => {
    render(<AccountError error={new HttpError('', 403, 'MFA_REQUIRED')} onRetry={vi.fn()} />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/account/settings');
    expect(replace).not.toHaveBeenCalled();
  });

  it('không đủ quyền thì không mời bật xác thực hai lớp', () => {
    render(<AccountError error={new HttpError('', 403, 'FORBIDDEN')} onRetry={vi.fn()} />);
    expect(screen.queryByRole('link')).toBeNull();
  });
});
