import type { Overview } from '@homes/shared';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { WeeklyClients } from './weekly-clients';
import { Workload } from './workload';

const weeks = (buyers: number[]): Overview['weeks'] =>
  buyers.map((count, index) => ({
    start: new Date(Date.UTC(2026, 9, 5 + index * 7)).toISOString().slice(0, 10),
    buyers: count,
    sellers: index === 0 ? 2 : 0,
  }));

it('ít khách thì nói lý do, không vẽ', () => {
  render(<WeeklyClients weeks={weeks([1, 2, 3])} />);
  expect(screen.getByText(/^8 in the last 12 weeks/)).toBeInTheDocument();
  expect(screen.queryByRole('table', { hidden: true })).toBeNull();
});

it('đủ khách thì vẽ, chú thích theo tuần đang rê, có bảng số', () => {
  const { container } = render(<WeeklyClients weeks={weeks([4, 6, 3])} />);
  expect(screen.getByText('This week')).toBeInTheDocument();
  expect(screen.getAllByText('Buyers')[0]).toHaveTextContent('Buyers3');
  fireEvent.pointerEnter(container.querySelector('[data-week="2026-10-05"]')!);
  expect(screen.getByText('Week of Oct 5')).toBeInTheDocument();
  expect(screen.getAllByText('Sellers')[0]).toHaveTextContent('Sellers2');
  const rows = within(screen.getByRole('table', { hidden: true })).getAllByRole('row', {
    hidden: true,
  });
  expect(rows.map((row) => row.textContent)).toEqual([
    'Week startingBuyersSellers',
    'Oct 1930',
    'Oct 1260',
    'Oct 542',
  ]);
});

it('mỗi người dẫn tới khách của họ, kể cả khách chưa có ai', () => {
  render(
    <Workload
      agents={[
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
