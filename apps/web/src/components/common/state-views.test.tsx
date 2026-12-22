import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EmptyState, ErrorState, LoadingState } from './state-views';

describe('state views', () => {
  it('loading báo cho trình đọc màn hình bằng role status', () => {
    render(<LoadingState label="Loading homes">x</LoadingState>);
    expect(screen.getByRole('status', { name: 'Loading homes' })).toBeInTheDocument();
  });

  it('empty có hành động đi tiếp', () => {
    render(<EmptyState title="No homes" action={<a href="#search">Search</a>} />);
    expect(screen.getByRole('heading', { name: 'No homes' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Search' })).toBeInTheDocument();
  });

  it('error là alert và cho thử lại', async () => {
    const onRetry = vi.fn();
    render(<ErrorState title="Failed" description="Try again" onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Failed');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
