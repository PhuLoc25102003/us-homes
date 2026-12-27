import type { ListingCard, NearbyHome } from '@homes/shared';
import { describe, expect, it } from 'vitest';
import { pickHomes, startPlace, usualPlace, type Interests, withoutRepeats } from './nearby';

const NOTHING: Interests = { saved: [], seen: [], searches: [] };
const card = (values: Partial<NearbyHome>) =>
  ({
    id: 'home',
    city: 'Austin',
    state: 'TX',
    type: 'condo',
    priceUsd: 500_000,
    beds: 2,
    distanceMiles: 1,
    ...values,
  }) as NearbyHome;
const liked = (values: Partial<ListingCard>) => card({ id: 'liked', ...values });
const idsOf = (picks: ReturnType<typeof pickHomes>) => picks.map(({ home }) => home.id);

describe('usualPlace', () => {
  it('chưa làm gì thì không đoán', () => {
    expect(usualPlace(NOTHING)).toBeNull();
    expect(usualPlace({ ...NOTHING, searches: [{ state: 'TX' }, { beds: 3 }] })).toBeNull();
  });

  it('nhà đã lưu nặng hơn vài căn chỉ mở xem', () => {
    const seen = [liked({}), liked({})];
    const saved = [liked({ city: 'Miami', state: 'FL' })];
    expect(usualPlace({ ...NOTHING, seen })).toEqual({ city: 'Austin', state: 'TX' });
    expect(usualPlace({ ...NOTHING, seen, saved })).toEqual({ city: 'Miami', state: 'FL' });
  });

  it('gộp thành phố viết hoa thường khác nhau, và hiểu ZIP của tìm kiếm đã lưu', () => {
    const searches = [{ zip: '95125' }, { city: 'austin', state: 'TX' }];
    expect(usualPlace({ ...NOTHING, searches })).toEqual({ zip: '95125' });
    expect(usualPlace({ ...NOTHING, searches, seen: [liked({})] })).toMatchObject({
      city: 'austin',
    });
  });
});

describe('startPlace', () => {
  const areas = [
    { city: 'Austin', state: 'TX', longitude: -98 },
    { city: 'Miami', state: 'FL', longitude: -80 },
    { city: 'Orlando', state: 'FL', longitude: -81 },
    { city: 'Seattle', state: 'WA', longitude: -122 },
  ];

  it('lấy nơi nhiều nhà nhất cùng múi giờ với máy', () => {
    const cityAt = (offset: number) => startPlace(areas, offset)?.place.city;
    expect([-5, -6, -8].map(cityAt)).toEqual(['Miami', 'Austin', 'Seattle']);
  });

  it('múi giờ chưa có nhà, hay ở nước khác, thì lấy nơi nhiều nhà nhất và nói đúng như vậy', () => {
    const busiest = { place: { city: 'Austin', state: 'TX' }, isInZone: false };
    expect(startPlace(areas, -7)).toEqual(busiest);
    expect(startPlace(areas, 7)).toEqual(busiest);
    expect(startPlace([], -6)).toBeNull();
  });
});

describe('pickHomes', () => {
  it('chưa biết gu thì xếp theo khoảng cách', () => {
    const homes = [card({ id: 'far', distanceMiles: 9 }), card({ id: 'near', distanceMiles: 2 })];
    const picks = pickHomes(homes, NOTHING, 10);
    expect(idsOf(picks)).toEqual(['near', 'far']);
    expect(picks.map(({ reason }) => reason)).toEqual(['close', 'close']);
  });

  it('cùng một nơi, hai người có gu khác nhau thấy thứ tự khác nhau', () => {
    const homes = [
      card({ id: 'small', priceUsd: 400_000, beds: 1, distanceMiles: 3 }),
      card({ id: 'large', priceUsd: 1_400_000, beds: 4, type: 'single_family', distanceMiles: 3 }),
    ];
    const first = { ...NOTHING, saved: [liked({ priceUsd: 420_000, beds: 1 })] };
    const second = {
      ...NOTHING,
      saved: [liked({ priceUsd: 1_300_000, beds: 4, type: 'single_family' as const })],
    };
    expect(idsOf(pickHomes(homes, first, 10))).toEqual(['small', 'large']);
    expect(idsOf(pickHomes(homes, second, 10))).toEqual(['large', 'small']);
  });

  it('nói đúng vì sao chọn', () => {
    const interests = { ...NOTHING, searches: [{ maxPrice: 500_000, beds: 3, type: 'condo' }] };
    const reasonOf = (values: Partial<NearbyHome>) =>
      pickHomes([card(values)], interests as Interests, 10)[0]?.reason;
    expect(reasonOf({ priceUsd: 480_000, beds: 3 })).toBe('priceAndBeds');
    expect(reasonOf({ priceUsd: 480_000, beds: 1 })).toBe('price');
    expect(reasonOf({ priceUsd: 900_000, beds: 3 })).toBe('beds');
    expect(reasonOf({ priceUsd: 900_000, beds: 1 })).toBe('type');
    expect(reasonOf({ priceUsd: 900_000, beds: 1, type: 'land' })).toBe('close');
  });

  it('một căn quá đắt không kéo lệch gu về giá', () => {
    const prices = [400_000, 420_000, 9_000_000];
    const interests = { ...NOTHING, seen: prices.map((priceUsd) => liked({ priceUsd, beds: 1 })) };
    const [pick] = pickHomes([card({ priceUsd: 410_000 })], interests, 10);
    expect(pick?.reason).toBe('price');
  });

  it('nhà đã xem hay đã lưu xếp sau nhà mới, nhưng vẫn còn', () => {
    const known = card({ id: 'known', distanceMiles: 0 });
    const homes = [known, card({ id: 'new', priceUsd: 5_000_000, distanceMiles: 10 })];
    expect(idsOf(pickHomes(homes, { ...NOTHING, seen: [known] }, 10))).toEqual(['new', 'known']);
  });

  it('chỉ hiện vài căn dù quanh đó có rất nhiều', () => {
    const homes = Array.from({ length: 50 }, (_, index) => card({ id: `h${index}` }));
    expect(pickHomes(homes, NOTHING, 10)).toHaveLength(8);
  });
});

describe('withoutRepeats', () => {
  const picks = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ home: { id } }));
  it('bỏ nhà đã có ở phần bên dưới, trừ khi còn quá ít', () => {
    expect(withoutRepeats(picks, ['b']).map(({ home }) => home.id)).toEqual(['a', 'c', 'd', 'e']);
    expect(withoutRepeats(picks, ['a', 'b'])).toEqual(picks);
  });
});
