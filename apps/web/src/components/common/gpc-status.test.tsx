import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { GpcStatus } from './gpc-status';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
afterEach(() => vi.unstubAllGlobals());

it.each([
  [true, 'legal.gpcOn'],
  [false, 'legal.gpcOff'],
  [undefined, 'legal.gpcOff'],
])('tín hiệu %s hiện %s', (globalPrivacyControl, text) => {
  vi.stubGlobal('navigator', { globalPrivacyControl });
  render(<GpcStatus />);
  expect(screen.getByRole('status').textContent).toBe(text);
});
