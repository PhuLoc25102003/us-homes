import type { Lead } from '@homes/shared';
import { expect, it } from 'vitest';
import { groupByClient } from './lead-list';

const lead = (id: string, email: string | null, phone: string | null) =>
  ({ id, email, phone }) as Lead;
const idsOf = (leads: Lead[]) => groupByClient(leads).map((group) => group.map(({ id }) => id));

it('gom tin trùng email hoặc số điện thoại, giữ chỗ của tin mới nhất', () => {
  expect(
    idsOf([
      lead('1', 'ann@example.com', null),
      lead('2', 'bob@example.com', '+14085550100'),
      lead('3', 'ann@example.com', '+14085550199'),
      lead('4', null, '+14085550100'),
    ]),
  ).toEqual([
    ['1', '3'],
    ['2', '4'],
  ]);
});

it('khách không có email không bị gom chung với nhau', () => {
  expect(idsOf([lead('1', null, '+14085550100'), lead('2', null, '+14085550101')])).toEqual([
    ['1'],
    ['2'],
  ]);
});
