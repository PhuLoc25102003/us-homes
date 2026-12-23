import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Workload } from './workload';

it('mỗi người dẫn tới khách của họ, kể cả khách chưa có ai', () => {
  render(
    <Workload
      count={2}
      top={[
        { person: { id: 'a1', name: 'Ann' }, waiting: 3, contacted: 1 },
        { person: null, waiting: 1, contacted: 0 },
      ]}
    />,
  );
  expect(screen.getByRole('link', { name: 'Ann' })).toHaveAttribute(
    'href',
    expect.stringContaining('/account/inbox?agent=a1'),
  );
  expect(screen.getByRole('link', { name: 'Nobody yet' })).toHaveAttribute(
    'href',
    expect.stringContaining('agent=none'),
  );
  expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('3 waiting · 1 contacted');
});

it('chỉ có link xem hết khi còn người chưa hiện', () => {
  const top = [{ person: { id: 'a1', name: 'Ann' }, waiting: 0, contacted: 0 }];
  const { rerender } = render(<Workload count={1} top={top} />);
  expect(screen.queryByRole('link', { name: 'See all staff' })).toBeNull();
  rerender(<Workload count={9} top={top} />);
  expect(screen.getByRole('link', { name: 'See all staff' })).toHaveAttribute(
    'href',
    expect.stringContaining('/account/staff'),
  );
});
