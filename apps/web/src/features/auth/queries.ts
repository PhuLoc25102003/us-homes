import { queryOptions } from '@tanstack/react-query';
import type { AuthUser } from '@homes/shared';
import { toHttpError } from '@/lib/api/http-error';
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

/** Người làm ở công ty môi giới, có khu quản lý nhà. */
export const isStaff = (user: AuthUser) => user.role !== 'BUYER';
/** Người làm việc với khách. ADMIN chỉ hỗ trợ kỹ thuật: không đọc hộp thư, không có hồ sơ. */
export const isAgent = (user: AuthUser) => isStaff(user) && user.role !== 'ADMIN';
