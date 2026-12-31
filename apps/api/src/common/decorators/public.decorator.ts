import { applyDecorators, SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const OPTIONAL_AUTH_KEY = 'optionalAuth';
export const ANY_ORIGIN_KEY = 'anyOrigin';

/** Đánh dấu route không cần đăng nhập. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/**
 * Cho trang khác gửi dữ liệu tới route công khai này. Chỉ dùng khi nơi gọi không phải web của mình
 * và route có cách khác để biết yêu cầu là thật, như `state` của Apple hoặc mã trong link.
 */
export const AnyOrigin = () => SetMetadata(ANY_ORIGIN_KEY, true);

/** Khách gọi được. Nếu có phiên đăng nhập thì xác thực, đọc bằng `@OptionalUser()`. */
export const OptionalAuth = () => applyDecorators(Public(), SetMetadata(OPTIONAL_AUTH_KEY, true));
