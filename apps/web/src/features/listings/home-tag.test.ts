import { describe, expect, it } from 'vitest';
import { homeTag } from './home-tag';

const NOW = Date.parse('2026-12-25T00:00:00Z');
const openHouse = (endsAt: string) => ({
  id: 'o',
  startsAt: '2026-12-24T00:00:00Z',
  endsAt,
  timeZone: 'America/Chicago' as const,
});
const home = {
  status: 'active' as const,
  listedAt: '2026-12-20T00:00:00Z',
  priceCutUsd: null,
  nextOpenHouse: null,
};

describe('homeTag', () => {
  it('puts an open house before a price cut, and a price cut before a new home', () => {
    const cut = { ...home, priceCutUsd: 5000 };
    expect(homeTag({ ...cut, nextOpenHouse: openHouse('2026-12-26T00:00:00Z') }, NOW)).toBe(
      'openHouse',
    );
    expect(homeTag(cut, NOW)).toBe('priceCut');
    expect(homeTag(home, NOW)).toBe('new');
  });

  it('drops tags that are out of date', () => {
    const old = { ...home, listedAt: '2026-12-01T00:00:00Z' };
    expect(homeTag(old, NOW)).toBeNull();
    expect(homeTag({ ...old, nextOpenHouse: openHouse('2026-12-24T20:00:00Z') }, NOW)).toBeNull();
    expect(homeTag({ ...home, status: 'sold' }, NOW)).toBeNull();
  });
});
