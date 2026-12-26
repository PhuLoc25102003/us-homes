import type { ListingArea } from '@homes/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { AreaDirectory } from './area-directory';

const cities = (state: string, count: number): ListingArea[] =>
  Array.from({ length: count }, (_, index) => ({
    city: `${state} city ${String.fromCharCode(65 + index)}`,
    state,
    // Thành phố đứng sau theo ABC lại nhiều nhà hơn.
    count: index + 1,
    minPriceUsd: 300_000,
    photoUrl: null,
    longitude: -98,
  }));
const cityLinks = () => screen.queryAllByRole('link', { name: /city/ });

it('ít thành phố thì hiện hết, không có ô tìm', () => {
  render(<AreaDirectory areas={cities('TX', 7)} />);
  expect(cityLinks()).toHaveLength(7);
  expect(screen.queryByRole('searchbox')).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
});

it('nhiều thành phố thì mỗi bang hiện 5 nơi nhiều nhà nhất, mở ra được', async () => {
  const user = userEvent.setup();
  render(<AreaDirectory areas={[...cities('TX', 9), ...cities('CA', 4)]} />);
  expect(cityLinks()).toHaveLength(5 + 4);
  expect(screen.queryByRole('link', { name: /TX city A/ })).toBeNull();
  expect(screen.getByRole('link', { name: /TX city I/ })).toBeVisible();
  // Nơi thu gọn vẫn có link cho máy tìm kiếm.
  expect(document.querySelectorAll('li a')).toHaveLength(13);

  const toggle = screen.getByRole('button', { expanded: false });
  await user.click(toggle);
  expect(cityLinks()).toHaveLength(13);
  await user.click(toggle);

  // Tìm thì ra cả nơi đang thu gọn.
  await user.type(screen.getByRole('searchbox'), 'tx city a');
  expect(cityLinks()).toHaveLength(1);
});

it('từ 4 bang thì có ô chọn bang, chọn rồi thì hiện đủ thành phố của bang đó', async () => {
  const user = userEvent.setup();
  render(
    <AreaDirectory
      areas={[...cities('TX', 9), ...['CA', 'FL', 'WA'].flatMap((state) => cities(state, 3))]}
    />,
  );
  await user.click(screen.getByRole('combobox', { name: 'State' }));
  await user.click(screen.getByRole('option', { name: 'Texas' }));
  expect(cityLinks()).toHaveLength(9);
});

it('ảnh lớn mở đầu bằng nơi nhiều nhà nhất, chỉ tới nơi nào thì đổi sang nơi đó', async () => {
  const user = userEvent.setup();
  render(<AreaDirectory areas={[...cities('CA', 3), ...cities('TX', 9)]} />);
  const stage = document.querySelector('[data-area-stage]');
  expect(stage).toHaveTextContent('TX city I');
  await user.hover(screen.getByRole('link', { name: /CA city B/ }));
  expect(stage).toHaveTextContent('CA city B');
});
