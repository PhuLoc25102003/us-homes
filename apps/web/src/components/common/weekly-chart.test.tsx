import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { WeeklyChart } from './weekly-chart';

const show = (buyers: number[]) => {
  const weeks = buyers.map((count, index) => ({
    start: new Date(Date.UTC(2026, 9, 5 + index * 7)).toISOString().slice(0, 10),
    values: [count, index === 0 ? 2 : 0] as [number, number],
  }));
  return render(<WeeklyChart title="New clients" series={['Buyers', 'Sellers']} weeks={weeks} />);
};

it('chưa có ai thì nói rõ, không vẽ', () => {
  render(
    <WeeklyChart title="Views" series={['Views']} weeks={[{ start: '2026-10-05', values: [0] }]} />,
  );
  expect(screen.getByText(/^Nothing in the last 12 weeks/)).toBeInTheDocument();
  expect(screen.queryByRole('table', { hidden: true })).toBeNull();
});

it('có khách thì có tổng, chú thích và bảng số, tuần mới nhất đứng đầu', () => {
  show([4, 6, 3]);
  expect(screen.getByText('15')).toBeInTheDocument();
  expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    'Buyers',
    'Sellers',
  ]);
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
