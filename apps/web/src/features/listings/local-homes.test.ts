import { beforeEach, describe, expect, it } from 'vitest';
import { recentSearches, seenHomes } from './local-homes';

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

it('xoá được cả danh sách', () => {
  seenHomes.add('a');
  seenHomes.clear();
  expect(seenHomes.read()).toEqual([]);
});

describe('recentSearches', () => {
  it('mỗi nơi chỉ giữ lần tìm cuối, mới nhất trước', () => {
    recentSearches.add({ city: 'Austin', state: 'TX' });
    recentSearches.add({ city: 'Miami', state: 'FL' });
    recentSearches.add({ city: 'austin', state: 'TX', beds: 3 });
    expect(recentSearches.read()).toEqual([
      { city: 'austin', state: 'TX', beds: 3 },
      { city: 'Miami', state: 'FL' },
    ]);
  });

  it('không giữ từ khoá, và bỏ qua khi khách chưa lọc gì', () => {
    recentSearches.add({ status: 'active', sort: 'newest', keyword: 'wheelchair ramp' });
    expect(localStorage.getItem('homes.searched')).toBeNull();
  });

  it('chữ hỏng trên máy thì coi như chưa có', () => {
    localStorage.setItem('homes.searched', '{oops');
    expect(recentSearches.read()).toEqual([]);
  });

  it('chỉ giữ 5 nơi', () => {
    for (let zip = 10_000; zip < 10_008; zip += 1) recentSearches.add({ zip: String(zip) });
    expect(recentSearches.read()).toHaveLength(5);
  });
});
