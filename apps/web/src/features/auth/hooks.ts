'use client';

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type {
  AcceptStaffInviteInput,
  AuthUser,
  ChangePasswordInput,
  ErrorCode,
  ForgotPasswordInput,
  LoginCodeInput,
  LoginInput,
  MfaCodeInput,
  MfaPasswordInput,
  RegisterInput,
  ResetPasswordInput,
  UpdateMeInput,
  VerifyEmailInput,
} from '@homes/shared';
import { startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { accountKey } from '@/lib/api/account-key';
import { browserApi } from '@/lib/api/client';
import { HttpError, toHttpError } from '@/lib/api/http-error';
import { downloadFile } from '@/lib/download-file';
import { useLocale } from '@/lib/use-locale';
import { useMe } from '@/lib/use-me';
import { listingKeys } from '@/features/listings/queries';
import { noteMethod } from './remembered-accounts';
import {
  authKeys,
  devicesOptions,
  mfaOptions,
  passkeysOptions,
  photoOptions,
  staffInviteOfferOptions,
} from './queries';

export { useMe };

/** Đổi người dùng thì bỏ mọi dữ liệu riêng của người trước khỏi bộ nhớ. */
function clearPrivateData(queryClient: QueryClient) {
  queryClient.removeQueries({ queryKey: accountKey });
  queryClient.removeQueries({ queryKey: listingKeys.saved });
}

function startSession(queryClient: QueryClient, user: AuthUser) {
  queryClient.setQueryData(authKeys.me, user);
  clearPrivateData(queryClient);
}

const hasCode = (error: Error | null, code: ErrorCode) =>
  error instanceof HttpError && error.code === code;

export function useLogin() {
  const queryClient = useQueryClient();
  const locale = useLocale();
  const login = useMutation({
    mutationFn: async (input: LoginInput) => {
      const { data, error, response } = await browserApi.POST('/api/v1/auth/login', {
        body: { ...input, locale },
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data.user;
    },
    // `null` là còn phải nhập mã xác thực hai lớp.
    onSuccess: (user) => {
      noteMethod('email');
      if (user) startSession(queryClient, user);
    },
  });
  const { error } = login;
  const status = error instanceof HttpError ? error.status : 0;
  /** Khoá i18n nói vì sao không vào được. Mất mạng hay thử quá nhiều lần không phải sai mật khẩu. */
  const errorKey = !error
    ? null
    : hasCode(error, 'EMAIL_NOT_VERIFIED')
      ? 'login.unverified'
      : status === 429
        ? 'login.tooMany'
        : status >= 400 && status < 500
          ? 'login.error'
          : 'login.failed';
  return { ...login, errorKey } as const;
}

/** API luôn trả "đã nhận": email chưa có tài khoản nhận mail mời đăng ký. */
export function useSendLoginCode() {
  const locale = useLocale();
  const send = useMutation({
    mutationFn: async (input: ForgotPasswordInput) => {
      const { response, error } = await browserApi.POST('/api/v1/auth/login/email-code', {
        body: { ...input, locale },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
  });
  const errorKey = !send.error
    ? null
    : hasCode(send.error, 'TOO_MANY_REQUESTS')
      ? 'loginCode.tooManySent'
      : 'loginCode.sendFailed';
  return { ...send, errorKey } as const;
}

export function useLoginWithCode() {
  const queryClient = useQueryClient();
  const login = useMutation({
    mutationFn: async (body: LoginCodeInput) => {
      const { data, error, response } = await browserApi.POST(
        '/api/v1/auth/login/email-code/verify',
        { body },
      );
      if (!data) throw toHttpError(response.status, error);
      return data.data.user;
    },
    // `null` là còn phải nhập mã xác thực hai lớp.
    onSuccess: (user) => {
      noteMethod('email');
      if (user) startSession(queryClient, user);
    },
  });
  const { error } = login;
  const errorKey = !error
    ? null
    : hasCode(error, 'LOGIN_CODE_INVALID')
      ? 'loginCode.wrong'
      : hasCode(error, 'TOO_MANY_REQUESTS')
        ? 'login.tooMany'
        : hasCode(error, 'ACCOUNT_LOCKED')
          ? 'loginCode.locked'
          : 'login.failed';
  return { ...login, errorKey } as const;
}

/** Bước hai của đăng nhập. */
export function useFinishLogin() {
  const queryClient = useQueryClient();
  const finish = useMutation({
    mutationFn: async (body: MfaCodeInput) => {
      const { data, error, response } = await browserApi.POST('/api/v1/auth/login/code', { body });
      if (!data) throw toHttpError(response.status, error);
      return data.data.user;
    },
    onSuccess: (user) => startSession(queryClient, user),
  });
  return {
    ...finish,
    isExpired: hasCode(finish.error, 'MFA_EXPIRED'),
    isCodeWrong: hasCode(finish.error, 'MFA_CODE_INVALID'),
  };
}

export const useMfa = () => useQuery(mfaOptions(browserApi));

/** Chưa chứng minh được là chủ tài khoản: sai mật khẩu, hoặc phiên đã cũ khi không có mật khẩu. */
const ownerErrors = (error: Error | null) => ({
  isPasswordWrong: hasCode(error, 'PASSWORD_INVALID'),
  isLoginOld: hasCode(error, 'LOGIN_AGAIN'),
});

/** Lấy khoá để quét mã. Chưa bật cho tới khi `useConfirmMfa` thành công. */
export function useSetUpMfa() {
  const setUp = useMutation({
    mutationFn: async (body: MfaPasswordInput) => {
      const { data, error, response } = await browserApi.POST('/api/v1/auth/mfa/setup', { body });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    // Có khoá bí mật và mã dự phòng: không giữ lại sau khi rời trang.
    gcTime: 0,
  });
  return { ...setUp, ...ownerErrors(setUp.error) };
}

/** Bật hay tắt xong thì tải lại mọi trang trong khu tài khoản: có trang vừa bị chặn vì chưa bật. */
export function useConfirmMfa() {
  const queryClient = useQueryClient();
  const confirm = useMutation({
    mutationFn: async (body: MfaCodeInput) => {
      const { response, error } = await browserApi.POST('/api/v1/auth/mfa/confirm', { body });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: accountKey }),
  });
  return { ...confirm, isCodeWrong: hasCode(confirm.error, 'MFA_CODE_INVALID') };
}

export function useDisableMfa() {
  const queryClient = useQueryClient();
  const disable = useMutation({
    mutationFn: async (body: MfaPasswordInput) => {
      const { response, error } = await browserApi.POST('/api/v1/auth/mfa/disable', { body });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: accountKey }),
  });
  return { ...disable, ...ownerErrors(disable.error) };
}

export function useRenewBackupCodes() {
  const renew = useMutation({
    mutationFn: async (body: MfaPasswordInput) => {
      const { data, error, response } = await browserApi.POST('/api/v1/auth/mfa/backup-codes', {
        body,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data.backupCodes;
    },
    gcTime: 0,
  });
  return { ...renew, ...ownerErrors(renew.error) };
}

export const usePasskeys = () => useQuery(passkeysOptions(browserApi));

/** Người dùng đóng hộp thoại của máy, hoặc để quá giờ. Không phải lỗi của web. */
const isDismissed = (error: Error | null) => error?.name === 'NotAllowedError';

/** Hỏi lại mật khẩu, rồi để máy của người dùng tạo passkey. */
export function useAddPasskey() {
  const queryClient = useQueryClient();
  const locale = useLocale();
  const add = useMutation({
    mutationFn: async (body: MfaPasswordInput) => {
      const start = await browserApi.POST('/api/v1/auth/passkeys/options', { body });
      if (!start.data) throw toHttpError(start.response.status, start.error);
      const credential = await startRegistration({ optionsJSON: start.data.data });
      const { response, error } = await browserApi.POST('/api/v1/auth/passkeys', {
        body: { credential, locale },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: authKeys.passkeys }),
  });
  return {
    ...add,
    isDismissed: isDismissed(add.error),
    ...ownerErrors(add.error),
    // Trình duyệt báo máy này đã có passkey của tài khoản.
    isAlreadyAdded: add.error?.name === 'InvalidStateError',
  };
}

export function useRemovePasskey(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { response, error } = await browserApi.DELETE('/api/v1/auth/passkeys/{id}', {
        params: { path: { id } },
      });
      // 404 là đã xoá ở tab khác.
      if (!response.ok && response.status !== 404) throw toHttpError(response.status, error);
    },
    // Không chờ tải lại: danh sách mới bỏ dòng này đi, khi đó lời báo thành công sẽ không chạy.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: authKeys.passkeys });
    },
  });
}

/** Đăng nhập không cần email: trình duyệt cho chọn passkey đã lưu. */
export function usePasskeyLogin() {
  const queryClient = useQueryClient();
  const login = useMutation({
    mutationFn: async () => {
      const start = await browserApi.POST('/api/v1/auth/login/passkey/options');
      if (!start.data) throw toHttpError(start.response.status, start.error);
      const credential = await startAuthentication({ optionsJSON: start.data.data });
      const { data, error, response } = await browserApi.POST('/api/v1/auth/login/passkey', {
        body: { credential },
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data.user;
    },
    onSuccess: (user) => startSession(queryClient, user),
  });
  return { ...login, isDismissed: isDismissed(login.error) };
}

/**
 * API luôn trả "đã nhận" để không lộ email nào có tài khoản. Người đăng ký xem hộp thư: email mới
 * nhận link xác minh, email đã dùng nhận mail báo đã có tài khoản.
 */
export function useSignup() {
  const locale = useLocale();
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
  const locale = useLocale();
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

/** Tên hiện ở header và mọi nơi khác lấy từ `me`. */
export function useRename() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: UpdateMeInput) => {
      const { data, error, response } = await browserApi.PATCH('/api/v1/users/me', { body });
      if (!data) throw toHttpError(response.status, error);
      return data.data.user;
    },
    onSuccess: (user) => {
      queryClient.setQueryData(authKeys.me, user);
      // Hồ sơ công khai, danh sách nhân viên cũng có tên này.
      void queryClient.invalidateQueries({ queryKey: accountKey });
    },
  });
}

export function usePhoto() {
  return useQuery(photoOptions(browserApi));
}

export function useSharePhoto() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (isShared: boolean) => {
      const { data, error, response } = await browserApi.PUT('/api/v1/users/me/photo', {
        body: { isShared },
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    onSuccess: (photo) => queryClient.setQueryData(authKeys.photo, photo),
  });
}

/** Các thiết bị khác bị đăng xuất, trình duyệt này nhận phiên mới. */
export function useChangePassword() {
  const queryClient = useQueryClient();
  const locale = useLocale();
  const change = useMutation({
    mutationFn: async (input: Omit<ChangePasswordInput, 'locale'>) => {
      const { error, response } = await browserApi.POST('/api/v1/auth/password', {
        body: { ...input, locale },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: authKeys.devices });
    },
  });
  const errorKey = !change.error
    ? null
    : hasCode(change.error, 'PASSWORD_INVALID')
      ? 'mfa.passwordWrong'
      : hasCode(change.error, 'TOO_MANY_REQUESTS')
        ? 'login.tooMany'
        : 'password.failed';
  return { ...change, errorKey } as const;
}

/** Cho người chỉ dùng Google hoặc Apple: đặt mật khẩu qua link trong mail. */
export function useSendPasswordLink() {
  const locale = useLocale();
  return useMutation({
    mutationFn: async () => {
      const { error, response } = await browserApi.POST('/api/v1/auth/password/link', {
        body: { locale },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
  });
}

export const useDevices = () => useQuery(devicesOptions(browserApi));

/** Đăng xuất một thiết bị khác, hoặc mọi thiết bị khác khi không có `id`. */
export function useEndDevices(id?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error, response } = id
        ? await browserApi.DELETE('/api/v1/auth/devices/{id}', { params: { path: { id } } })
        : await browserApi.DELETE('/api/v1/auth/devices');
      // 404 là phiên đó đã đóng rồi.
      if (!response.ok && response.status !== 404) throw toHttpError(response.status, error);
    },
    // Không chờ tải lại: dòng này biến mất khi có danh sách mới, lời báo sẽ không chạy.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: authKeys.devices });
    },
  });
}

/** Tải bản sao dữ liệu của mình thành một file JSON. */
export function useDownloadMyData() {
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await browserApi.GET('/api/v1/users/me/export');
      if (!data) throw toHttpError(response.status, error);
      downloadFile(
        'my-data.json',
        new Blob([JSON.stringify(data.data, null, 2)], { type: 'application/json' }),
      );
    },
  });
}

/** Vì sao lời mời không dùng được. */
function inviteErrorKey(error: Error | null) {
  if (!error) return null;
  if (hasCode(error, 'LINK_INVALID') || hasCode(error, 'VALIDATION_ERROR')) return 'join.invalid';
  if (hasCode(error, 'CONFLICT')) return 'join.unavailable';
  return hasCode(error, 'TOO_MANY_REQUESTS') ? 'login.tooMany' : 'join.failed';
}

export function useStaffInviteOffer(token: string) {
  const offer = useQuery(staffInviteOfferOptions(token, browserApi));
  return { ...offer, errorKey: inviteErrorKey(offer.error) } as const;
}

export function useAcceptStaffInvite() {
  const accept = useMutation({
    mutationFn: async (body: AcceptStaffInviteInput) => {
      const { error, response } = await browserApi.POST('/api/v1/agents/staff/invites/accept', {
        body,
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
  });
  return { ...accept, errorKey: inviteErrorKey(accept.error) } as const;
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
