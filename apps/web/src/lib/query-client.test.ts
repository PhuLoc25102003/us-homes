import { describe, expect, it } from 'vitest';
import { HttpError } from './api/http-error';
import { shouldRetryQuery } from './query-client';

describe('shouldRetryQuery', () => {
  it('không lặp lại lỗi 4xx, trừ 429', () => {
    expect(shouldRetryQuery(0, new HttpError('x', 404, 'NOT_FOUND'))).toBe(false);
    expect(shouldRetryQuery(0, new HttpError('x', 429, 'TOO_MANY_REQUESTS'))).toBe(true);
  });

  it('lặp lại lỗi mạng và 5xx tối đa 2 lần', () => {
    expect(shouldRetryQuery(0, new Error('network'))).toBe(true);
    expect(shouldRetryQuery(1, new HttpError('x', 503, 'SERVICE_UNAVAILABLE'))).toBe(true);
    expect(shouldRetryQuery(2, new HttpError('x', 503, 'SERVICE_UNAVAILABLE'))).toBe(false);
  });
});
