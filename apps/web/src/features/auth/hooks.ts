'use client';

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type {
  AuthUser,
  ErrorCode,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  VerifyEmailInput,
} from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { accountKey } from '@/lib/api/account-key';
import { browserApi } from '@/lib/api/client';
import { HttpError, toHttpError } from '@/lib/api/http-error';
import { downloadJson } from '@/lib/download-json';
import { DEFAULT_LOCALE, isLocale } from '@/lib/i18n/config';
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

/** Ngôn ngữ đang xem, gửi kèm để API viết mail đúng tiếng. */
function useMailLocale() {
  const { i18n } = useTranslation();
  return isLocale(i18n.language) ? i18n.language : DEFAULT_LOCALE;
}

const hasCode = (error: Error | null, code: ErrorCode) =>
  error instanceof HttpError && error.code === code;

export function useLogin() {
  const queryClient = useQueryClient();
  const locale = useMailLocale();
  const login = useMutation({
    mutationFn: async (input: LoginInput) => {
      const { data, error, response } = await browserApi.POST('/api/v1/auth/login', {
        body: { ...input, locale },
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data.user;
    },
    onSuccess: (user) => startSession(queryClient, user),
  });
  return { ...login, isUnverified: hasCode(login.error, 'EMAIL_NOT_VERIFIED') };
}

/**
 * API luôn trả "đã nhận" để không lộ email nào có tài khoản. Người đăng ký xem hộp thư: email mới
 * nhận link xác minh, email đã dùng nhận mail báo đã có tài khoản.
 */
export function useSignup() {
  const locale = useMailLocale();
  return useMutation({
    mutationFn: async (input: RegisterInput) => {
      const { response, error } = await browserApi.POST('/api/v1/auth/register', {
        body: { ...input, locale },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
  });
}

export function useVerifyEmail() {
  return useMutation({
    mutationFn: async (body: VerifyEmailInput) => {
      const { response, error } = await browserApi.POST('/api/v1/auth/verify-email', { body });
      if (!response.ok) throw toHttpError(response.status, error);
    },
  });
}

export function useForgotPassword() {
  const locale = useMailLocale();
  return useMutation({
    mutationFn: async (input: ForgotPasswordInput) => {
      const { response, error } = await browserApi.POST('/api/v1/auth/forgot-password', {
        body: { ...input, locale },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
  });
}

/** Đổi mật khẩu làm mọi phiên cũ hết hiệu lực, kể cả phiên ở trình duyệt này. */
export function useResetPassword() {
  const queryClient = useQueryClient();
  const reset = useMutation({
    mutationFn: async (body: ResetPasswordInput) => {
      const { response, error } = await browserApi.POST('/api/v1/auth/reset-password', { body });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => {
      queryClient.setQueryData(authKeys.me, null);
      clearPrivateData(queryClient);
    },
  });
  return { ...reset, isLinkInvalid: hasCode(reset.error, 'LINK_INVALID') };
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
