import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { FocusBand } from './focus-band';

const show = (isClear: boolean) => (
  <FocusBand
    headline="Two people are waiting"
    action={isClear ? null : { href: '/inbox', label: 'Answer them' }}
    chart={null}
    facts={[
      { label: 'Buyers', value: 2, href: '/buyers' },
      { label: 'Reply', value: '–' },
    ]}
  />
);

it('có việc chờ thì có nút, hết việc thì không', () => {
  const { rerender } = render(show(false));
  expect(screen.getByRole('link', { name: 'Answer them' })).toHaveAttribute('href', '/inbox');
  expect(screen.getByRole('link', { name: /^Buyers/ })).toHaveAttribute('href', '/buyers');
  rerender(show(true));
  expect(screen.queryByRole('link', { name: 'Answer them' })).toBeNull();
  expect(screen.getByRole('heading', { name: 'Two people are waiting' })).toBeInTheDocument();
});
