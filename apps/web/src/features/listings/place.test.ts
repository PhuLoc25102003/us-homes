import { describe, expect, it } from 'vitest';
import { formatPlace, parsePlace } from './place';

describe('parsePlace', () => {
  it.each([
    ['95125', { zip: '95125' }, '95125'],
    ['San Jose, CA 95125-1234', { zip: '95125' }, '95125'],
    ['Austin, TX', { city: 'Austin', state: 'TX' }, 'Austin, TX'],
    ['austin tx', { city: 'austin', state: 'TX' }, 'austin, TX'],
    ['Austin, Texas', { city: 'Austin', state: 'TX' }, 'Austin, TX'],
    ['St. Louis', { city: 'St. Louis' }, 'St. Louis'],
    ['New York', { city: 'New York' }, 'New York'],
    ['NY', { state: 'NY' }, 'New York'],
    [' north  carolina ', { state: 'NC' }, 'North Carolina'],
    ['Santa Fe', { city: 'Santa Fe' }, 'Santa Fe'],
    ['', {}, ''],
  ])('%s', (text, place, label) => {
    const parsed = parsePlace(text);
    expect(parsed).toEqual({ city: null, state: null, zip: null, ...place });
    expect(formatPlace(parsed)).toBe(label);
  });
});
