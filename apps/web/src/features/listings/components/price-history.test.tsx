import type { PriceEvent } from '@homes/shared';
import { render, screen } from '@testing-library/react';
import { useTranslation } from 'react-i18next';
import { expect, it } from 'vitest';
import type { Translate } from '@/lib/i18n/server';
import { priceSeries } from '../price-series';
import { PriceHistory } from './price-history';

const event = (at: string, priceUsd: number, changeUsd: number | null): PriceEvent => ({
  at: `${at}T12:00:00.000Z`,
  priceUsd,
  changeUsd,
  status: changeUsd === null ? 'active' : null,
});
const EVENTS = [
  event('2026-03-02', 450_000, -30_000),
  event('2026-02-01', 480_000, -20_000),
  event('2026-01-01', 500_000, null),
];
const NOW = '2026-05-01T12:00:00.000Z';

function History({ events }: { events: PriceEvent[] }) {
  const { t } = useTranslation();
  return <PriceHistory events={events} now={NOW} t={t as unknown as Translate} />;
}

it('chỉ vẽ khi giá đổi từ hai lần, danh sách luôn đủ', () => {
  const { container, rerender } = render(<History events={EVENTS.slice(1)} />);
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(container.querySelector('[data-price-chart]')).toBeNull();
  rerender(<History events={EVENTS} />);
  expect(screen.getAllByRole('listitem')).toHaveLength(3);
  expect(container.querySelector('[data-price-chart]')).not.toBeNull();
});

it('đổi trạng thái không tính là đổi giá', () => {
  const pending = { ...event('2026-04-01', 480_000, 0), status: 'pending' as const };
  expect(priceSeries([pending, ...EVENTS.slice(1)], NOW)).toBeNull();
});

it('đường giá đi từ cũ tới mới, kéo tới hôm nay khi nhà còn bán', () => {
  expect(priceSeries(EVENTS, NOW)?.map(({ priceUsd, isNow }) => [priceUsd, isNow])).toEqual([
    [500_000, false],
    [480_000, false],
    [450_000, false],
    [450_000, true],
  ]);
  expect(priceSeries(EVENTS, null)).toHaveLength(3);
});
