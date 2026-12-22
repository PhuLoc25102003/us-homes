import { describe, expect, it } from 'vitest';
import { cn, formatNumber, formatUsd } from './utils';

describe('format', () => {
  it('USD không có số lẻ và có dấu phân cách', () => {
    expect(formatUsd(899000)).toBe('$899,000');
    expect(formatNumber(1500)).toBe('1,500');
  });
});

describe('cn', () => {
  it('gộp class và để class sau thắng', () => {
    expect(cn('px-2', false, 'px-4')).toBe('px-4');
    expect(cn('text-small', 'text-text')).toBe('text-small text-text');
  });
});
