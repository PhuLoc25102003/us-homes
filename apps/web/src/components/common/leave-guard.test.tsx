import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { askBeforeLeaving } from '@/lib/leave-guard';
import { LeaveGuard } from './leave-guard';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

it('còn chữ chưa lưu thì hỏi, đồng ý mới đi', async () => {
  const { rerender } = render(<LeaveGuard isDirty />);
  act(() => void expect(askBeforeLeaving('/en/account/calendar')).toBe(true));
  await userEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
  expect(push).not.toHaveBeenCalled();
  act(() => void askBeforeLeaving('/en/account/calendar'));
  await userEvent.click(screen.getByRole('button', { name: 'Leave without saving' }));
  expect(push).toHaveBeenCalledWith('/en/account/calendar');

  rerender(<LeaveGuard isDirty={false} />);
  expect(askBeforeLeaving('/en/account/calendar')).toBe(false);
});
