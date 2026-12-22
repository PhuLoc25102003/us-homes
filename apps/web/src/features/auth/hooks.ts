'use client';

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { AuthUser, LoginInput, RegisterInput } from '@homes/shared';
import { accountKey } from '@/lib/api/account-key';
import { browserApi } from '@/lib/api/client';
import { toHttpError } from '@/lib/api/http-error';
import { downloadJson } from '@/lib/download-json';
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

function startSession(queryClient: QueryClient, user: AuthUser) {
  queryClient.setQueryData(authKeys.me, user);
  clearPrivateData(queryClient);
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: LoginInput) => {
      const { data, error, response } = await browserApi.POST('/api/v1/auth/login', { body });
      if (!data) throw toHttpError(response.status, error);
      return data.data.user;
    },
    onSuccess: (user) => startSession(queryClient, user),
  });
}

/**
 * Đăng ký rồi đăng nhập luôn. API luôn trả "đã nhận" để không lộ email nào có tài khoản, nên email
 * đã dùng chỉ lộ ra khi mật khẩu không khớp: lúc đó kết quả là `null`.
 */
export function useSignup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: RegisterInput): Promise<AuthUser | null> => {
      const created = await browserApi.POST('/api/v1/auth/register', { body });
      if (!created.response.ok) throw toHttpError(created.response.status, created.error);
      const { email, password } = body;
      const { data, error, response } = await browserApi.POST('/api/v1/auth/login', {
        body: { email, password },
      });
      if (response.status === 401) return null;
      if (!data) throw toHttpError(response.status, error);
      return data.data.user;
    },
    onSuccess: (user) => {
      if (user) startSession(queryClient, user);
    },
  });
}

/** Tải bản sao dữ liệu của mình thành một file JSON. */
export function useDownloadMyData() {
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await browserApi.GET('/api/v1/users/me/export');
      if (!data) throw toHttpError(response.status, error);
      downloadJson('my-data.json', data.data);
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
