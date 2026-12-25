import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LoadMore } from './load-more';

/** Các bộ theo dõi đang chạy. Gọi `scrollNear` là giả vờ khách vừa lướt tới gần nút. */
let watching: Set<() => void>;
const scrollNear = () => act(() => [...watching].forEach((notify) => notify()));

beforeEach(() => {
  watching = new Set();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private readonly notify: () => void;
      constructor(onChange: (entries: { isIntersecting: boolean }[]) => void) {
        this.notify = () => onChange([{ isIntersecting: true }]);
      }
      observe() {
        watching.add(this.notify);
      }
      disconnect() {
        watching.delete(this.notify);
      }
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

const more = (props: { isLoading?: boolean; isError?: boolean; onLoad: () => void }) => (
  <LoadMore isLoading={false} {...props}>
    Show more
  </LoadMore>
);

it('lướt gần tới thì tự tải, vài lượt rồi đợi khách bấm', async () => {
  const onLoad = vi.fn();
  render(more({ onLoad }));
  expect(onLoad).not.toHaveBeenCalled();
  for (let step = 0; step < 5; step += 1) scrollNear();
  expect(onLoad).toHaveBeenCalledTimes(3);

  await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
  expect(onLoad).toHaveBeenCalledTimes(4);
  scrollNear();
  expect(onLoad).toHaveBeenCalledTimes(5);
});

it('đang tải thì không tải thêm, tải xong mới theo dõi tiếp', () => {
  const onLoad = vi.fn();
  const { rerender } = render(more({ onLoad, isLoading: true }));
  scrollNear();
  expect(onLoad).not.toHaveBeenCalled();
  rerender(more({ onLoad }));
  scrollNear();
  expect(onLoad).toHaveBeenCalledTimes(1);
});

it('lượt vừa rồi lỗi thì không tự gọi lại, nhưng bấm vẫn được', async () => {
  const onLoad = vi.fn();
  render(more({ onLoad, isError: true }));
  scrollNear();
  expect(onLoad).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
  expect(onLoad).toHaveBeenCalledTimes(1);
});
