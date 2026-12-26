import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from 'nuqs/adapters/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listingKeys } from '../queries';
import { AppliedFilters, ClearFilters, SearchFilters } from './search-filters';

const original = window.matchMedia('');
const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
const open = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const minPrice = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Min price' });
const type = (element: HTMLElement, value: string) =>
  fireEvent.change(element, { target: { value } });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const queries = () => onUrlUpdate.mock.calls.map(([event]) => event.queryString);

const AREAS = [
  { city: 'Austin', state: 'TX', count: 3, minPriceUsd: 540_000, coverPhotoUrl: null },
  { city: 'Miami', state: 'FL', count: 1, minPriceUsd: 760_000, coverPhotoUrl: null },
];

function renderFilters(searchParams = '', areas = AREAS) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(listingKeys.areas(), areas);
  render(
    <QueryClientProvider client={client}>
      <NuqsTestingAdapter hasMemory searchParams={searchParams} onUrlUpdate={onUrlUpdate}>
        <SearchFilters />
        <AppliedFilters />
        <ClearFilters />
      </NuqsTestingAdapter>
    </QueryClientProvider>,
  );
  return client;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.mocked(window.matchMedia).mockReset().mockReturnValue(original);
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
    open(/^Price: ?From \$100K/);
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
    type(screen.getByRole('combobox'), 'aus');
    expect(screen.queryByText('Miami, FL')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Austin, TX'));
    await wait(100);
    expect(queries().at(-1)).toBe('?view=map&city=Austin&state=TX');
    expect(screen.getByRole('combobox')).toHaveValue('Austin, TX');
  });

  it('gợi ý tải về sau khi đã gõ thì Enter vẫn chọn dòng đầu', async () => {
    const client = renderFilters('', []);
    type(screen.getByRole('combobox'), 'aus');
    expect(screen.getByRole('option')).toHaveTextContent('Search in aus');
    act(() => void client.setQueryData(listingKeys.areas(), AREAS));
    await wait(100);
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
    await wait(100);
    expect(queries().at(-1)).toBe('?city=Austin&state=TX');
  });

  it('phím mũi tên đổi dòng đang chọn', async () => {
    renderFilters();
    const place = screen.getByRole('combobox');
    type(place, 'aus');
    fireEvent.keyDown(place, { key: 'ArrowDown' });
    fireEvent.keyDown(place, { key: 'Enter' });
    await wait(100);
    expect(queries().at(-1)).toBe('?city=aus');
  });

  it('báo đúng danh sách đang mở hay đóng', async () => {
    renderFilters();
    const place = screen.getByRole('combobox');
    expect(place).toHaveAttribute('aria-expanded', 'false');
    expect(place).not.toHaveAttribute('aria-controls');
    type(place, 'aus');
    await wait(100);
    expect(place).toHaveAttribute('aria-expanded', 'true');
    expect(place).toHaveAttribute('aria-controls', screen.getByRole('listbox').id);
  });

  it('gõ ZIP thì tìm theo ZIP', async () => {
    renderFilters();
    type(screen.getByRole('combobox'), '95125');
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
    await wait(100);
    expect(queries().at(-1)).toBe('?zip=95125');
  });

  it('năm gõ dở không lọc và không mất chữ, nút Filters đếm điều kiện', async () => {
    renderFilters('?maxHoa=0');
    open('Filters 1');
    const year = screen.getByRole('textbox', { name: 'Built in or after' });
    type(year, '1990');
    await wait(500);
    expect(queries().at(-1)).toBe('?maxHoa=0&minYear=1990');
    expect(screen.getByRole('button', { name: 'Filters 2', hidden: true })).toBeInTheDocument();
    type(year, '199');
    await wait(500);
    expect(queries().at(-1)).toBe('?maxHoa=0');
    expect(year).toHaveValue('199');
    type(screen.getByRole('textbox', { name: 'Words in the description' }), 'p');
    await wait(500);
    expect(queries().at(-1)).toBe('?maxHoa=0');
  });

  it('nút xoá chỉ có khi đang lọc, giữ cách xem', async () => {
    renderFilters('?city=Austin&beds=3&view=map');
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await wait(100);
    expect(queries().at(-1)).toBe('?view=map');
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
  });

  it('bấm nhãn của một điều kiện thì chỉ bỏ điều kiện đó', async () => {
    renderFilters('?beds=3&minYear=1990');
    open(/^Remove filter: ?Built 1990 or later/);
    await wait(100);
    expect(queries().at(-1)).toBe('?beds=3');
  });

  it('mỗi đặc điểm một nhãn, bỏ một thứ thì giữ các thứ còn lại', async () => {
    renderFilters('?features=fireplace,pool&minGarage=2');
    open(/^Remove filter: ?Private pool/);
    await wait(100);
    expect(queries().at(-1)).toBe('?features=fireplace&minGarage=2');
    open('Filters 2');
    const dialog = within(screen.getByRole('dialog', { name: 'Filters' }));
    expect(dialog.getByRole('checkbox', { name: 'Fireplace' })).toBeChecked();
    fireEvent.click(dialog.getByRole('checkbox', { name: 'EV charger' }));
    await wait(100);
    expect(queries().at(-1)).toBe('?features=fireplace,ev_charger&minGarage=2');
  });

  it('một nút mở mọi điều kiện, kèm số đang bật', () => {
    renderFilters('?beds=3&minPrice=100000&minYear=1990');
    open('Filters 3');
    const dialog = screen.getByRole('dialog', { name: 'Filters' });
    expect(within(dialog).getByRole('textbox', { name: 'Min price' })).toHaveValue('100000');
    expect(within(dialog).getByRole('button', { name: 'Clear filters' })).toBeInTheDocument();
  });

  it('màn rộng thì hộp Filters không lặp lại điều kiện đã có nút riêng trên thanh', () => {
    vi.mocked(window.matchMedia).mockImplementation(
      (query) => ({ ...original, matches: !query.includes('96rem') }) as MediaQueryList,
    );
    renderFilters('?beds=3&minPrice=100000&minYear=1990&maxMonthly=4000');
    open('Filters 2');
    const dialog = within(screen.getByRole('dialog', { name: 'Filters' }));
    expect(dialog.queryByRole('textbox', { name: 'Min price' })).not.toBeInTheDocument();
    expect(dialog.queryByRole('group', { name: 'Beds' })).not.toBeInTheDocument();
    expect(dialog.getByRole('textbox', { name: /^Most you want to pay/ })).toHaveValue('4000');
    expect(dialog.getByRole('textbox', { name: 'Built in or after' })).toHaveValue('1990');
  });

  it('bấm lại ô đang chọn thì bỏ điều kiện đó', async () => {
    renderFilters('?beds=3&minYear=1990');
    open('Filters 2');
    fireEvent.click(screen.getAllByRole('radio', { name: '3+' })[0]!);
    await wait(100);
    expect(queries().at(-1)).toBe('?minYear=1990');
  });
});
