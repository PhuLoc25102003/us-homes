import { HttpException, HttpStatus } from '@nestjs/common';
import { ERROR_CODES, type ErrorCode } from '@homes/shared';

/** Lỗi nghiệp vụ. `AllExceptionsFilter` đọc `code`, `message`, `details` để trả về client. */
export class AppError extends HttpException {
  constructor(
    readonly code: ErrorCode,
    message: string,
    status: HttpStatus,
    details?: unknown,
  ) {
    super({ code, message, details }, status);
  }
}

export function forbiddenError(): AppError {
  return new AppError(
    ERROR_CODES.FORBIDDEN,
    'You do not have permission to do this',
    HttpStatus.FORBIDDEN,
  );
}

export function unauthorizedError(): AppError {
  return new AppError(ERROR_CODES.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED);
}
