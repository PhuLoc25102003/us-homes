import { queryOptions } from '@tanstack/react-query';
import type { AuthUser, OAuthProvider } from '@homes/shared';
import { env } from '@/env';
import { HttpError, toHttpError } from '@/lib/api/http-error';
import { orNull } from '@/lib/api/or-null';
import type { Api } from '@/lib/api/types';

export const authKeys = { me: ['auth', 'me'] as const };

/** Người dùng hiện tại, `null` khi chưa đăng nhập (401 không phải lỗi). */
export function meOptions(api: Api) {
  return queryOptions({
    queryKey: authKeys.me,
    queryFn: async (): Promise<AuthUser | null> => {
      const { data, error, response } = await api.GET('/api/v1/users/me');
      if (response.status === 401) return null;
      if (!data) throw toHttpError(response.status, error);
      return data.data.user;
    },
    retry: false,
    staleTime: 5 * 60_000,
  });
}

/** Trang dưới `/account` gặp `null` thì coi như hết phiên, để `AccountError` đưa về đăng nhập. */
export const signedOutError = new HttpError('Signed out', 401, 'UNAUTHORIZED');

/** Người làm ở công ty môi giới, có khu quản lý nhà. */
export const isStaff = (user: AuthUser) => user.role !== 'BUYER';
/** Người làm việc với khách. ADMIN chỉ hỗ trợ kỹ thuật: không đọc hộp thư, không có hồ sơ. */
export const isAgent = (user: AuthUser) => isStaff(user) && user.role !== 'ADMIN';

/** Google, Apple: chỉ những nơi API đã có khoá. Không tải được thì coi như không có. */
export async function fetchOAuthProviders(api: Api): Promise<OAuthProvider[]> {
  return (await orNull(api.GET('/api/v1/auth/oauth/providers')))?.data.providers ?? [];
}

/** Địa chỉ mà trình duyệt mở để bắt đầu đăng nhập. */
export const oauthStartUrl = (provider: OAuthProvider, locale: string) =>
  `${env.NEXT_PUBLIC_API_URL}/api/v1/auth/oauth/${provider}?locale=${locale}`;
