'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUser, LoginInput } from '@homes/shared';
import { browserApi } from '@/lib/api/client';
import { toHttpError } from '@/lib/api/http-error';
import { listingKeys } from '@/features/listings/queries';

export const authKeys = { me: ['auth', 'me'] as const };

/** Người dùng hiện tại, `null` khi chưa đăng nhập (401 không phải lỗi). */
export function useMe() {
  return useQuery({
    queryKey: authKeys.me,
    queryFn: async (): Promise<AuthUser | null> => {
      const { data, error, response } = await browserApi.GET('/api/v1/users/me');
      if (response.status === 401) return null;
      if (!data) throw toHttpError(response.status, error);
      return data.data.user;
    },
    retry: false,
    staleTime: 5 * 60_000,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: LoginInput) => {
      const { data, error, response } = await browserApi.POST('/api/v1/auth/login', {
        body: input,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data.user;
    },
    onSuccess: (user) => {
      queryClient.setQueryData(authKeys.me, user);
      return queryClient.invalidateQueries({ queryKey: listingKeys.saved });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await browserApi.POST('/api/v1/auth/logout');
    },
    onSuccess: () => {
      queryClient.setQueryData(authKeys.me, null);
      queryClient.removeQueries({ queryKey: listingKeys.saved });
    },
  });
}
