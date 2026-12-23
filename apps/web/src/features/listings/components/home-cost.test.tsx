import { estimateHomeCost, type HomeCostFacts } from '@homes/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';
import { formatUsd } from '@/lib/utils';
import { rememberDownPayment } from '../down-payment';
import { HomeCost } from './home-cost';

const HOME: HomeCostFacts = {
  type: 'condo',
  priceUsd: 500_000,
  propertyTaxYearlyUsd: 6000,
  hoaMonthlyUsd: null,
};
const down = () => screen.getByRole('textbox', { name: 'Down payment ($)' });
/** Số lớn, theo tên của nó. */
const figure = (name: string) =>
  within(screen.getAllByText(name)[0]!.closest('div')!).getAllByRole('definition')[0];

beforeEach(() => localStorage.clear());

it('hiện ba con số và nói số nào từ tin đăng, số nào ước tính', () => {
  render(<HomeCost home={HOME} />);
  const cost = estimateHomeCost(HOME);
  expect(down()).toHaveValue('100,000');
  expect(figure('Cash to get the keys')).toHaveTextContent('$115,000');
  expect(figure('Every month')).toHaveTextContent(formatUsd(cost.monthlyUsd));
  expect(figure('Total after 5 years')).toHaveTextContent(formatUsd(cost.totalPaidUsd));
  expect(screen.getByText('Property tax').closest('dt')).toHaveTextContent('From the listing');
  expect(screen.getByText('Home insurance').closest('dt')).toHaveTextContent('Our estimate');
  expect(screen.queryByText('Mortgage insurance')).toBeNull();
  // Các dòng cộng lại đúng bằng tổng đang hiện.
  const list = screen.getByText('Loan and interest').closest('dl')!;
  const values = within(list)
    .getAllByRole('definition')
    .map((cell) => Number(cell.textContent.replace(/\D/g, '')));
  const total = values.pop();
  expect(values.reduce((sum, value) => sum + value, 0)).toBe(total);
});

it('sửa số thì tính lại; trả trước ít thì có bảo hiểm khoản vay', async () => {
  const user = userEvent.setup();
  render(<HomeCost home={HOME} />);
  await user.clear(down());
  await user.type(down(), '$50,000');
  expect(figure('Cash to get the keys')).toHaveTextContent('$65,000');
  expect(screen.getByText('Mortgage insurance')).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Change more numbers' }));
  const tax = screen.getByRole('textbox', { name: 'Property tax per year ($)' });
  await user.clear(tax);
  await user.type(tax, '12000');
  expect(screen.getByText('Property tax').closest('div')).toHaveTextContent('Property tax$1,000');

  await user.clear(down());
  await user.type(down(), 'abc');
  expect(screen.getByText('Check the numbers you entered.')).toBeVisible();
  // Bỏ trống thì về số ban đầu, không phải 0.
  await user.clear(down());
  await user.tab();
  expect(down()).toHaveValue('100,000');
});

it('dùng tiền trả trước đã nhập ở bộ lọc, không quá giá nhà', () => {
  rememberDownPayment(80_000);
  const { unmount } = render(<HomeCost home={HOME} />);
  expect(down()).toHaveValue('80,000');
  unmount();
  rememberDownPayment(900_000);
  render(<HomeCost home={HOME} />);
  expect(down()).toHaveValue('500,000');
});
