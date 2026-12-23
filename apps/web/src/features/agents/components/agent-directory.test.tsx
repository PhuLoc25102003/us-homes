import type { AgentSummary } from '@homes/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { AgentDirectory } from './agent-directory';

const agents = (count: number): AgentSummary[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `id${index}`,
    name: `Person ${String.fromCharCode(65 + index)}`,
    photoUrl: null,
    bio: '',
    licenseNumber: null,
    homeCount: 0,
    areas: [],
    homePhotos: [],
  }));
const links = () => screen.queryAllByRole('link');

it('ít agent thì hiện hết, không có ô tìm', () => {
  render(<AgentDirectory agents={agents(8)} locale="en" />);
  expect(links()).toHaveLength(8);
  expect(screen.queryByRole('searchbox')).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
});

it('nhiều agent thì hiện dần, tìm được cả người chưa hiện', async () => {
  const user = userEvent.setup();
  render(<AgentDirectory agents={agents(20)} locale="en" />);
  expect(links()).toHaveLength(8);
  // Người chưa hiện vẫn có link trong HTML cho máy tìm kiếm.
  expect(document.querySelectorAll('a')).toHaveLength(20);

  await user.click(screen.getByRole('button', { name: /more/i }));
  expect(links()).toHaveLength(16);

  await user.type(screen.getByRole('searchbox'), 'person t');
  expect(links()).toHaveLength(1);
  await user.type(screen.getByRole('searchbox'), 'zzz');
  expect(links()).toHaveLength(0);
  await user.click(screen.getByRole('button', { name: /all/i }));
  expect(links()).toHaveLength(8);
});
