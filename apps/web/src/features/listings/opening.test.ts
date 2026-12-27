import type { ListingCard } from '@homes/shared';
import { describe, expect, it } from 'vitest';
import { OPENING_FRAMES, pickOpening } from './opening';

const home = (id: string, city = id, coverPhotoUrl: string | null = `${id}.jpg`) =>
  ({ id, city, state: 'TX', coverPhotoUrl, addressLine: '1 Main St', priceUsd: 1 }) as ListingCard;
const pick = (homes: ListingCard[], newest: ListingCard[] = []) =>
  pickOpening(homes, newest, ({ id }) => `/${id}`).map(({ id }) => id);

describe('pickOpening', () => {
  it('ưu tiên nhà và ảnh chưa có ở phần nhà mới nhất', () => {
    const newest = [home('a')];
    const more = [home('b', 'b', 'a.jpg'), home('c'), home('d'), home('e'), home('f')];
    expect(pick(more, newest)).toEqual(['c', 'd', 'e', 'f']);
  });

  it('khác thành phố đứng trước, không lặp ảnh, bỏ nhà chưa có ảnh', () => {
    const homes = [
      home('a', 'Austin'),
      home('b', 'Austin'),
      home('c', 'Dallas', 'a.jpg'),
      home('d', 'Waco', null),
      home('e', 'Plano'),
    ];
    expect(pick(homes)).toEqual(['a', 'e', 'b']);
  });

  it('web ít nhà thì lấy cả nhà mới nhất', () => {
    expect(pick([], [home('a'), home('b', 'a'), home('c')])).toEqual(['a', 'c', 'b']);
  });

  it('không quá số khung, và không treo một khung lẻ', () => {
    expect(pick(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => home(id)))).toHaveLength(OPENING_FRAMES);
    expect(pick([home('a')])).toEqual([]);
  });
});
