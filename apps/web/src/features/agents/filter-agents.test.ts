import { expect, it } from 'vitest';
import { agentAreas, filterAgents } from './filter-agents';

const SAN_JOSE = { city: 'San Jose', state: 'CA' };
const AUSTIN = { city: 'Austin', state: 'TX' };
const agents = [
  { name: 'José Núñez', areas: [SAN_JOSE, AUSTIN] },
  { name: 'Ann Lee', areas: [SAN_JOSE] },
  { name: 'Bo Kim', areas: [] },
];
const names = (text: string, area = '') => filterAgents(agents, text, area).map(({ name }) => name);

it('tìm theo tên, bỏ qua hoa thường, dấu và khoảng trắng thừa', () => {
  expect(names('jose nu')).toEqual(['José Núñez']);
  expect(names('  LEE ')).toEqual(['Ann Lee']);
  expect(names('')).toHaveLength(3);
  expect(names('zzz')).toEqual([]);
});

it('lọc theo thành phố, gộp được với tên', () => {
  expect(names('', 'San Jose, CA')).toEqual(['José Núñez', 'Ann Lee']);
  expect(names('ann', 'Austin, TX')).toEqual([]);
});

it('danh sách thành phố không trùng, xếp theo tên', () => {
  expect(agentAreas(agents)).toEqual(['Austin, TX', 'San Jose, CA']);
});
