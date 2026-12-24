/** Mã lỗi trả về trong `error.code`. Frontend dùng mã này để chọn thông báo. */
export const ERROR_CODES = {
  BAD_REQUEST: 'BAD_REQUEST',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  ACCOUNT_LOCKED: 'ACCOUNT_LOCKED',
  EMAIL_NOT_VERIFIED: 'EMAIL_NOT_VERIFIED',
  LINK_INVALID: 'LINK_INVALID',
  /** Mã đăng nhập gửi qua mail sai, đã dùng, hết hạn hoặc bị thử quá nhiều lần. */
  LOGIN_CODE_INVALID: 'LOGIN_CODE_INVALID',
  /** Nhân viên phải bật xác thực hai lớp trước. */
  MFA_REQUIRED: 'MFA_REQUIRED',
  MFA_CODE_INVALID: 'MFA_CODE_INVALID',
  /** Bước nhập mã đã hết hạn hoặc sai quá nhiều lần, phải đăng nhập lại. */
  MFA_EXPIRED: 'MFA_EXPIRED',
  PASSWORD_INVALID: 'PASSWORD_INVALID',
  /** Phiên mở đã lâu và tài khoản không có mật khẩu để hỏi lại. */
  LOGIN_AGAIN: 'LOGIN_AGAIN',
  PASSKEY_FAILED: 'PASSKEY_FAILED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  LISTING_NOT_FOUND: 'LISTING_NOT_FOUND',
  LEAD_NOT_FOUND: 'LEAD_NOT_FOUND',
  ADDRESS_NOT_LOCATED: 'ADDRESS_NOT_LOCATED',
  SAVED_HOME_LIMIT: 'SAVED_HOME_LIMIT',
  SAVED_SEARCH_LIMIT: 'SAVED_SEARCH_LIMIT',
  /** File không phải CSV, thiếu cột, không có nhà nào hoặc quá nhiều nhà. */
  CSV_INVALID: 'CSV_INVALID',
  PHOTO_LIMIT: 'PHOTO_LIMIT',
  OPEN_HOUSE_LIMIT: 'OPEN_HOUSE_LIMIT',
  /** Buổi mở cửa đã qua, hoặc quá xa. */
  OPEN_HOUSE_DATE: 'OPEN_HOUSE_DATE',
  /** Giờ xem nhà đã qua, hoặc quá xa. */
  TOUR_DATE: 'TOUR_DATE',
  /** Máy chủ mail không nhận thư, khách chưa nhận được gì. */
  MAIL_FAILED: 'MAIL_FAILED',
  /** Máy chủ chưa có kho ảnh. */
  UPLOAD_UNAVAILABLE: 'UPLOAD_UNAVAILABLE',
  CONSENT_REQUIRED: 'CONSENT_REQUIRED',
  METHOD_NOT_ALLOWED: 'METHOD_NOT_ALLOWED',
  CONFLICT: 'CONFLICT',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  UNSUPPORTED_MEDIA_TYPE: 'UNSUPPORTED_MEDIA_TYPE',
  UNPROCESSABLE_ENTITY: 'UNPROCESSABLE_ENTITY',
  TOO_MANY_REQUESTS: 'TOO_MANY_REQUESTS',
  REQUEST_ERROR: 'REQUEST_ERROR',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  DB_UNAVAILABLE: 'DB_UNAVAILABLE',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];
