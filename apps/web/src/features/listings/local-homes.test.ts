import { beforeEach, expect, it } from 'vitest';
import { hiddenHomes, seenHomes } from './local-homes';

beforeEach(() => localStorage.clear());

it('xem lại thì lên đầu, không lặp', () => {
  ['a', 'b', 'a'].forEach(seenHomes.add);
  expect(seenHomes.read()).toEqual(['a', 'b']);
});

it('chỉ giữ 50 nhà mới nhất', () => {
  for (let index = 0; index < 60; index += 1) seenHomes.add(`h${index}`);
  expect(seenHomes.read()).toHaveLength(50);
  expect(seenHomes.read()[0]).toBe('h59');
});

it('hai danh sách không lẫn nhau, bỏ được từng nhà', () => {
  seenHomes.add('a');
  hiddenHomes.add('b');
  hiddenHomes.add('c');
  hiddenHomes.remove('b');
  expect(hiddenHomes.read()).toEqual(['c']);
  seenHomes.clear();
  expect(seenHomes.read()).toEqual([]);
});
