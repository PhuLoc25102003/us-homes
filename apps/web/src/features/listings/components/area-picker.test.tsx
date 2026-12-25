import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AreaPicker } from './area-picker';

const getCurrentPosition = vi.fn<Geolocation['getCurrentPosition']>();
const stored = () => localStorage.getItem('homes.nearby');
const setGeolocation = (value: unknown) =>
  Object.defineProperty(navigator, 'geolocation', { value, configurable: true });

function show() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AreaPicker />
    </QueryClientProvider>,
  );
  return screen.getByRole('button', { name: 'Use my location' });
}

beforeEach(() => {
  localStorage.clear();
  getCurrentPosition.mockReset();
  setGeolocation({ getCurrentPosition });
  vi.stubGlobal('fetch', () => Promise.resolve(Response.json({ data: [] })));
});
afterEach(() => vi.unstubAllGlobals());

it('chỉ hỏi vị trí khi khách bấm, và chỉ giữ số đã làm tròn', async () => {
  const button = show();
  expect(getCurrentPosition).not.toHaveBeenCalled();
  getCurrentPosition.mockImplementation((found) =>
    found({ coords: { latitude: 30.267153, longitude: -97.743057 } } as GeolocationPosition),
  );
  await userEvent.click(button);
  await waitFor(() => expect(stored()).toBe('{"latitude":30.27,"longitude":-97.74}'));
});

it('khách từ chối thì nói gõ nơi chốn, không lưu gì', async () => {
  getCurrentPosition.mockImplementation((_found, failed) =>
    failed?.({ code: 1 } as GeolocationPositionError),
  );
  await userEvent.click(show());
  expect(await screen.findByText(/did not share your location/)).toBeVisible();
  expect(stored()).toBeNull();
});

it('máy không hỗ trợ hoặc tìm không ra thì nói lý do khác', async () => {
  setGeolocation(undefined);
  await userEvent.click(show());
  expect(await screen.findByText(/could not find your location/)).toBeVisible();
});

it('gõ thành phố hay ZIP thì nhớ; cả một bang thì không nhận', async () => {
  show();
  const field = screen.getByRole('combobox');
  await userEvent.type(field, 'Texas{Enter}');
  expect(await screen.findByText(/whole state is too large/)).toBeVisible();
  expect(stored()).toBeNull();
  await userEvent.type(field, 'Austin, TX{Enter}');
  expect(stored()).toBe('{"state":"TX","city":"Austin"}');
});
