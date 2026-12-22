import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from 'nuqs/adapters/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listingKeys } from '../queries';
import { SearchFilters } from './search-filters';

const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
const open = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const minPrice = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Min price' });
const type = (element: HTMLElement, value: string) =>
  fireEvent.change(element, { target: { value } });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const queries = () => onUrlUpdate.mock.calls.map(([event]) => event.queryString);

function renderFilters(searchParams = '') {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(listingKeys.areas(), [
    { city: 'Austin', state: 'TX', count: 3, minPriceUsd: 540_000, coverPhotoUrl: null },
    { city: 'Miami', state: 'FL', count: 1, minPriceUsd: 760_000, coverPhotoUrl: null },
  ]);
  render(
    <QueryClientProvider client={client}>
      <NuqsTestingAdapter hasMemory searchParams={searchParams} onUrlUpdate={onUrlUpdate}>
        <SearchFilters />
      </NuqsTestingAdapter>
    </QueryClientProvider>,
  );
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  onUrlUpdate.mockReset();
});

describe('SearchFilters', () => {
  it('gõ giá nhiều phím chỉ đổi URL một lần, bỏ ký tự không phải số', async () => {
    renderFilters();
    open('Price');
    for (const text of ['$5', '$50', '$500,000']) {
      type(minPrice(), text);
      await wait(100);
    }
    expect(minPrice()).toHaveValue('500000');
    expect(queries()).toEqual([]);
    await wait(500);
    expect(queries()).toEqual(['?minPrice=500000']);
  });

  it('gõ tiếp ngay sau khi URL đổi thì không mất chữ, rời ô thì áp dụng ngay', async () => {
    renderFilters();
    open('Price');
    type(minPrice(), '50');
    await wait(500);
    type(minPrice(), '500');
    await wait(50);
    expect(minPrice()).toHaveValue('500');
    fireEvent.blur(minPrice());
    await wait(100);
    expect(queries().at(-1)).toBe('?minPrice=500');
  });

  it('kéo thanh giá theo nấc, nút hiện điều kiện đang lọc', async () => {
    renderFilters('?minPrice=100000');
    open(/From \$100K/);
    const [low, high] = screen.getAllByRole('slider');
    expect(low).toHaveAttribute('aria-valuetext', '$100K');
    expect(high).toHaveAttribute('aria-valuetext', 'No max');
    act(() => high!.focus());
    fireEvent.keyDown(high!, { key: 'ArrowLeft' });
    await wait(100);
    expect(queries().at(-1)).toBe('?minPrice=100000&maxPrice=4500000');
    act(() => low!.focus());
    fireEvent.keyDown(low!, { key: 'Home' });
    await wait(100);
    expect(queries().at(-1)).toBe('?maxPrice=4500000');
    expect(screen.getByText('Price:').parentElement).toHaveTextContent('Price: Up to $4.5M');
  });

  it('gợi ý thành phố có nhà, chọn thì bỏ khung bản đồ', async () => {
    renderFilters('?view=map&bbox=-98,30,-97,31');
    open('City, state or ZIP');
    type(screen.getByRole('combobox'), 'aus');
    expect(screen.queryByText('Miami, FL')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Austin, TX'));
    await wait(100);
    expect(queries().at(-1)).toBe('?view=map&city=Austin&state=TX');
    expect(screen.getByRole('button', { name: /ZIP.*Austin, TX$/ })).toBeInTheDocument();
  });

  it('gõ ZIP thì tìm theo ZIP', async () => {
    renderFilters();
    open('City, state or ZIP');
    type(screen.getByRole('combobox'), '95125');
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
    await wait(100);
    expect(queries().at(-1)).toBe('?zip=95125');
  });

  it('nút xoá chỉ có khi đang lọc, giữ cách xem', async () => {
    renderFilters('?city=Austin&beds=3&view=map');
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await wait(100);
    expect(queries().at(-1)).toBe('?view=map');
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
  });
});
