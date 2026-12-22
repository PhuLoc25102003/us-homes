import { apiErrorSchema } from '@homes/shared';

export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

/** Đổi body lỗi chung của API thành `HttpError`. */
export function toHttpError(status: number, body: unknown): HttpError {
  const parsed = apiErrorSchema.safeParse(body);
  if (parsed.success) {
    const { code, message, details, requestId } = parsed.data.error;
    return new HttpError(message, status, code, details, requestId);
  }
  return new HttpError('Request failed', status, 'UNKNOWN_ERROR');
}
