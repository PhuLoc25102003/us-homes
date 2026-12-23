import { queryOptions } from '@tanstack/react-query';
import type { AuthUser, Device, MfaStatus, OAuthProvider, Passkey } from '@homes/shared';
import { env } from '@/env';
import { accountKey } from '@/lib/api/account-key';
import { HttpError, toHttpError } from '@/lib/api/http-error';
import { orNull } from '@/lib/api/or-null';
import type { Api } from '@/lib/api/types';
import { routes } from '@/lib/routes';

export const authKeys = {
  me: ['auth', 'me'] as const,
  mfa: [...accountKey, 'mfa'] as const,
  passkeys: [...accountKey, 'passkeys'] as const,
  devices: [...accountKey, 'devices'] as const,
};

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

export function mfaOptions(api: Api) {
  return queryOptions({
    queryKey: authKeys.mfa,
    queryFn: async (): Promise<MfaStatus> => {
      const { data, error, response } = await api.GET('/api/v1/auth/mfa');
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

export function passkeysOptions(api: Api) {
  return queryOptions({
    queryKey: authKeys.passkeys,
    queryFn: async (): Promise<Passkey[]> => {
      const { data, error, response } = await api.GET('/api/v1/auth/passkeys');
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

export function devicesOptions(api: Api) {
  return queryOptions({
    queryKey: authKeys.devices,
    queryFn: async (): Promise<Device[]> => {
      const { data, error, response } = await api.GET('/api/v1/auth/devices');
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

/** Trang dưới `/account` gặp `null` thì coi như hết phiên, để `AccountError` đưa về đăng nhập. */
export const signedOutError = new HttpError('Signed out', 401, 'UNAUTHORIZED');

/** Người làm ở công ty môi giới, có khu quản lý nhà. */
export const isStaff = (user: AuthUser) => user.role !== 'BUYER';
/** Người làm việc với khách. ADMIN chỉ hỗ trợ kỹ thuật: không đọc hộp thư, không có hồ sơ. */
export const isAgent = (user: AuthUser) => isStaff(user) && user.role !== 'ADMIN';

/** Quản lý một công ty. */
export const isManager = (user: AuthUser) => user.role === 'BROKER_ADMIN';
/** Hỗ trợ cả trang: quản lý mọi tài khoản. */
export const isSiteSupport = (user: AuthUser) => user.role === 'ADMIN';

/** Trang mở ra sau khi đăng nhập. */
export const homeOf = (user: AuthUser) => (isStaff(user) ? routes.manageHomes : routes.savedHomes);

/** Google, Apple: chỉ những nơi API đã có khoá. Không tải được thì coi như không có. */
export async function fetchOAuthProviders(api: Api): Promise<OAuthProvider[]> {
  return (await orNull(api.GET('/api/v1/auth/oauth/providers')))?.data.providers ?? [];
}

/** Địa chỉ mà trình duyệt mở để bắt đầu đăng nhập. */
export const oauthStartUrl = (provider: OAuthProvider, locale: string) =>
  `${env.NEXT_PUBLIC_API_URL}/api/v1/auth/oauth/${provider}?locale=${locale}`;

/** Mã trong link không đổi nội dung, và nhận lời xong thì link hỏng, nên chỉ hỏi một lần. */
export function staffInviteOfferOptions(token: string, api: Api) {
  return queryOptions({
    queryKey: ['staff-invite', token],
    staleTime: Infinity,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.POST('/api/v1/agents/staff/invites/offer', {
        body: { token },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}
