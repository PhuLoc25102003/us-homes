import { act, fireEvent, render, screen } from '@testing-library/react';
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from 'nuqs/adapters/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchFilters } from './search-filters';

const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
const city = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'City' });
const type = (element: HTMLElement, value: string) =>
  fireEvent.change(element, { target: { value } });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const queries = () => onUrlUpdate.mock.calls.map(([event]) => event.queryString);

function renderFilters(searchParams = '') {
  render(
    <NuqsTestingAdapter hasMemory searchParams={searchParams} onUrlUpdate={onUrlUpdate}>
      <SearchFilters />
    </NuqsTestingAdapter>,
  );
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  onUrlUpdate.mockReset();
});

describe('SearchFilters', () => {
  it('gõ nhiều phím chỉ đổi URL một lần, sau khi ngừng gõ', async () => {
    renderFilters();
    for (const text of ['A', 'Au', 'Aus', 'Austin']) {
      type(city(), text);
      await wait(100);
    }
    expect(city()).toHaveValue('Austin');
    expect(queries()).toEqual([]);

    await wait(500);
    expect(queries()).toEqual(['?city=Austin']);
  });

  it('gõ tiếp ngay sau khi URL đổi thì không mất chữ', async () => {
    renderFilters();
    type(city(), 'San');
    await wait(500);
    type(city(), 'San J');
    await wait(50);
    expect(city()).toHaveValue('San J');
    await wait(500);
    expect(queries().at(-1)).toBe('?city=San+J');
  });

  it('rời ô thì áp dụng ngay', async () => {
    renderFilters();
    type(city(), 'Miami');
    fireEvent.blur(city());
    await wait(0);
    expect(queries()).toEqual(['?city=Miami']);
  });

  it('xoá bộ lọc làm trống ô nhập', async () => {
    renderFilters('?city=Austin');
    expect(city()).toHaveValue('Austin');
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await wait(100);
    expect(city()).toHaveValue('');
  });

  it('xoá bộ lọc ngay khi đang gõ thì chữ vừa gõ không quay lại', async () => {
    renderFilters();
    type(city(), 'Miami');
    fireEvent.blur(city());
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await wait(1000);
    expect(city()).toHaveValue('');
    expect(queries().at(-1)).toBe('');
  });

  it('ô giá bỏ ký tự không phải số', async () => {
    renderFilters();
    const price = screen.getByRole('textbox', { name: 'Min price' });
    type(price, '$500,000');
    expect(price).toHaveValue('500000');
    await wait(500);
    expect(queries()).toEqual(['?minPrice=500000']);
  });
});
