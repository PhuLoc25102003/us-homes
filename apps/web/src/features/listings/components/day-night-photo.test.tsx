import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DayNightPhoto } from './day-night-photo';

describe('DayNightPhoto', () => {
  it('thanh trượt dời mặt trời, và mặt trời lên cao hơn khi ra giữa', () => {
    render(<DayNightPhoto day="/day.jpg" night="/night.jpg" alt="House" />);
    const frame = screen.getByRole('img', { name: 'House' }).parentElement!;
    const top = () => parseFloat(frame.style.getPropertyValue('--sun-y'));
    const start = top();

    fireEvent.change(screen.getByRole('slider', { name: 'Sun position' }), {
      target: { value: '50' },
    });

    expect(frame.style.getPropertyValue('--sun-x')).toBe('50%');
    expect(top()).toBeLessThan(start);
  });
});
