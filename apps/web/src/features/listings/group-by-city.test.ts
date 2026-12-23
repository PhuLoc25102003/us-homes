import type { ListingCard } from '@homes/shared';
import { expect, it } from 'vitest';
import { groupByCity } from './group-by-city';

const home = (id: string, city: string, state: string) => ({ id, city, state }) as ListingCard;

it('gom theo thành phố, nhiều nhà trước, giữ thứ tự trong nhóm', () => {
  const groups = groupByCity([
    home('1', 'Austin', 'TX'),
    home('2', 'San Jose', 'CA'),
    home('3', 'San Jose', 'CA'),
  ]);
  expect(groups.map(({ id, homes }) => [id, homes.map((item) => item.id)])).toEqual([
    ['san-jose-ca', ['2', '3']],
    ['austin-tx', ['1']],
  ]);
});

it('hai thành phố trùng tên ở hai bang là hai nhóm', () => {
  expect(groupByCity([home('1', 'Portland', 'OR'), home('2', 'Portland', 'ME')])).toHaveLength(2);
});

it('không có nhà thì không có nhóm', () => {
  expect(groupByCity([])).toEqual([]);
});
