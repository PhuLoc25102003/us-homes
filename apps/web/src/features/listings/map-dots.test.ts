import { describe, expect, it } from 'vitest';
import { crowdedIds } from './map-dots';

const homes = [
  { id: 'a', longitude: -121.89, latitude: 37.33 },
  { id: 'b', longitude: -121.92, latitude: 37.26 },
  { id: 'far', longitude: -80.19, latitude: 25.76 },
];

describe('crowdedIds', () => {
  it('marks homes whose prices would overlap, and leaves lone homes alone', () => {
    expect([...crowdedIds(homes, 3)]).toEqual(['a', 'b']);
  });

  it('gives every home its price once the map is close enough', () => {
    expect(crowdedIds(homes, 13).size).toBe(0);
  });

  it('keeps homes at one address as dots at any zoom', () => {
    const same = [homes[0]!, { ...homes[0]!, id: 'unit-2' }];
    expect(crowdedIds(same, 18).size).toBe(2);
  });
});
