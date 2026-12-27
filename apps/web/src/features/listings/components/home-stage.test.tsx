import type { ListingPhoto } from '@homes/shared';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, expect, it } from 'vitest';
import { HomeStage } from './home-stage';

const photosOf = (count: number): ListingPhoto[] =>
  Array.from({ length: count }, (_, index) => ({
    url: `https://images.unsplash.com/photo-${index}`,
    alt: '',
    width: null,
    height: null,
  }));
const show = (count: number) =>
  render(
    <HomeStage listingId="1" photos={photosOf(count)} address="12 Oak St" bar={<p>$500,000</p>}>
      <h1>12 Oak St</h1>
    </HomeStage>,
  );
const frames = () =>
  screen.queryAllByRole('button', { name: /^Photo \d+ of/ }).map((frame) => frame.ariaLabel);

beforeAll(() => {
  // jsdom không giải nén ảnh.
  HTMLImageElement.prototype.decode = () => Promise.resolve();
});

it('nhà chưa có ảnh vẫn có địa chỉ và giá, không có nút ảnh nào', () => {
  show(0);
  expect(screen.getByRole('heading', { name: '12 Oak St' })).toBeInTheDocument();
  expect(screen.getByText('$500,000')).toBeInTheDocument();
  expect(screen.queryByRole('button')).toBeNull();
});

it('nhà một ảnh thì mở xem được nhưng không có nút lướt', () => {
  show(1);
  expect(screen.getByRole('button', { name: 'See photo' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Next photo' })).toBeNull();
  expect(frames()).toHaveLength(0);
});

it('khung nhỏ đổi theo nhóm bốn ảnh, chỉ ảnh đang xem có mô tả', async () => {
  const user = userEvent.setup();
  show(6);
  expect(frames()).toHaveLength(4);
  expect(frames()[0]).toContain('Photo 1 of');

  await user.click(screen.getByRole('button', { name: /^Photo 4 of/ }));
  await waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(1));
  await waitFor(() => expect(screen.getByRole('img')).toHaveAccessibleName(/^Photo 4 of/));
  expect(frames()[0]).toContain('Photo 1 of');

  await user.click(screen.getByRole('button', { name: 'Next photo' }));
  expect(frames().map((name) => name?.slice(0, 7))).toEqual([
    'Photo 3',
    'Photo 4',
    'Photo 5',
    'Photo 6',
  ]);
});
