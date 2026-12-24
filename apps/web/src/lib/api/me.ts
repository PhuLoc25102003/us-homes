import type { AuthUser } from '@homes/shared';
import { queryOptions } from '@tanstack/react-query';
import { toHttpError } from './http-error';
import type { Api } from './types';

/** Người dùng hiện tại, `null` khi chưa đăng nhập (401 không phải lỗi). */
export function meOptions(api: Api) {
  return queryOptions({
    queryKey: ['auth', 'me'],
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
