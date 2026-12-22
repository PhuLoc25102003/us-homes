import { describe, expect, it } from 'vitest';
import { suggestTimeZone } from './open-house';

describe('suggestTimeZone', () => {
  it.each([
    ['TX', 'America/Chicago'],
    ['AZ', 'America/Phoenix'],
    ['CA', 'America/Los_Angeles'],
    ['HI', 'Pacific/Honolulu'],
    ['FL', 'America/New_York'],
  ])('%s là %s', (state, zone) => expect(suggestTimeZone(state)).toBe(zone));
});
