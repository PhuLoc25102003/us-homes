import type { Activity } from '@homes/shared';
import { expect, it } from 'vitest';
import { groupRepeats } from './activity-list';

const row = (id: string, more: Partial<Activity> = {}): Activity => ({
  id,
  action: 'listing.photo.add',
  at: '2026-12-24T10:00:00.000Z',
  actorName: 'Ann',
  subject: { id: 'home', kind: 'home', label: '1 Main St', isDeleted: false },
  changes: [],
  edited: [],
  status: null,
  count: null,
  times: 1,
  ...more,
});
const idsOf = (items: Activity[]) => groupRepeats(items).map((group) => group.map(({ id }) => id));

it('gom việc giống hệt làm liền nhau', () => {
  expect(idsOf([row('1'), row('2'), row('3', { actorName: 'Bob' }), row('4')])).toEqual([
    ['1', '2'],
    ['3'],
    ['4'],
  ]);
});

it('việc có giá trị cũ và mới không bị gom, để không mất dòng nào', () => {
  const changes = [{ field: 'priceUsd', from: 1, to: 2 }];
  expect(idsOf([row('1', { changes }), row('2', { changes })])).toEqual([['1'], ['2']]);
});
