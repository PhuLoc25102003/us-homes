import { NOBODY } from '@homes/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { Select } from './select';

const people = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ value: `id-${index}`, label: `Person ${index}` }));

it('ít lựa chọn thì không có ô gõ', async () => {
  render(<Select id="x" searchable options={people(20)} />);
  expect(screen.getByRole('combobox')).toHaveTextContent('Person 0');
  expect(screen.queryByPlaceholderText('Type to search')).toBeNull();
});

it('nhiều lựa chọn thì gõ để tìm, không cần dấu, chọn bằng phím Enter', async () => {
  const user = userEvent.setup();
  const onPick = vi.fn();
  const options = [
    { value: '', label: 'Nobody' },
    ...people(59),
    { value: 'jose', label: 'José Núñez' },
  ];
  render(<Select id="x" searchable options={options} value="" onValueChange={onPick} />);

  await user.click(screen.getByRole('combobox'));
  expect(screen.getAllByRole('option')).toHaveLength(50);
  expect(screen.getByRole('status')).toHaveTextContent('Showing 50 of 61');

  await user.type(screen.getByPlaceholderText('Type to search'), 'jose nun');
  expect(screen.getAllByRole('option').map((item) => item.textContent)).toEqual(['José Núñez']);
  await user.keyboard('{Enter}');
  expect(onPick).toHaveBeenCalledExactlyOnceWith('jose');
  expect(screen.queryByRole('option')).toBeNull();
});

it('chỉ một dòng sáng, kể cả khi có "tất cả" và "chưa ai"', async () => {
  const user = userEvent.setup();
  const options = [{ value: '', label: 'All' }, { value: NOBODY, label: 'Nobody' }, ...people(30)];
  render(<Select id="x" searchable options={options} value="" />);
  await user.click(screen.getByRole('combobox'));
  expect(screen.getAllByRole('option', { selected: true })).toHaveLength(1);
});

it('không có ai khớp thì nói rõ', async () => {
  const user = userEvent.setup();
  render(<Select id="x" searchable options={people(30)} />);
  await user.click(screen.getByRole('combobox'));
  await user.type(screen.getByPlaceholderText('Type to search'), 'zzz');
  expect(screen.queryByRole('option')).toBeNull();
  expect(screen.getByRole('status')).toHaveTextContent('Nothing matches');
});
