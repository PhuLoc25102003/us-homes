import { describe, expect, it } from 'vitest';
import { findFairHousingPhrases } from './fair-housing';

describe('findFairHousingPhrases', () => {
  it.each([
    ['Quiet building, no children. Adults only!', ['no children', 'Adults only']],
    [
      'Perfect for couples in a Christian community',
      ['Perfect for couples', 'Christian community'],
    ],
    ['Edificio tranquilo, sin niños. Barrio católico.', ['sin niños', 'Barrio católico']],
    ['No\nkids, no kids', ['No\nkids', 'no kids']],
  ])('%s', (text, phrases) => expect(findFairHousingPhrases(text)).toEqual(phrases));

  it.each([
    'Family room, walk-in closet and mother-in-law suite',
    'Two blocks from Christian St, integrated appliances',
    'White kitchen, black countertops, wheelchair ramp',
    'Casino children area',
    '',
  ])('không báo nhầm: %s', (text) => expect(findFairHousingPhrases(text)).toEqual([]));
});
