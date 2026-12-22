'use client';

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { LoginInput } from '@homes/shared';
import { accountKey } from '@/lib/api/account-key';
import { browserApi } from '@/lib/api/client';
import { toHttpError } from '@/lib/api/http-error';
import { listingKeys } from '@/features/listings/queries';
import { authKeys, meOptions } from './queries';

export function useMe() {
  return useQuery(meOptions(browserApi));
}

/** Đổi người dùng thì bỏ mọi dữ liệu riêng của người trước khỏi bộ nhớ. */
function clearPrivateData(queryClient: QueryClient) {
  queryClient.removeQueries({ queryKey: accountKey });
  queryClient.removeQueries({ queryKey: listingKeys.saved });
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
      clearPrivateData(queryClient);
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
      clearPrivateData(queryClient);
    },
  });
}
