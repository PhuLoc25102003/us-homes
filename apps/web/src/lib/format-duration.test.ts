import { expect, it } from 'vitest';
import { formatDuration } from './format-duration';

it.each([
  [0.2, '1 minute'],
  [25, '25 minutes'],
  [59.8, '1 hour'],
  [180, '3 hours'],
  [47 * 60, '47 hours'],
  [3 * 24 * 60, '3 days'],
])('%s phút là %s', (minutes, text) => {
  expect(formatDuration(minutes, 'en')).toBe(text);
});

it('theo ngôn ngữ của trang', () => {
  expect(formatDuration(180, 'es')).toBe('3 horas');
});
