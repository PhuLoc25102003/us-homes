'use client';

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  CreateStaffInviteInput,
  SetAwayInput,
  StaffRole,
  UpdateAgentProfileInput,
  UpdateBrokerageInput,
} from '@homes/shared';
import { useRouter } from 'next/navigation';
import { accountKey } from '@/lib/api/account-key';
import { browserApi, photoRequest } from '@/lib/api/client';
import { HttpError, toHttpError } from '@/lib/api/http-error';
import { assertPhotoFile } from '@/lib/photo-file';
import { useAssignees } from '@/lib/use-assignees';
import { useLocale } from '@/lib/use-locale';
import {
  agentKeys,
  agentProfileOptions,
  brokerageOptions,
  colleaguesOptions,
  staffInvitesOptions,
  staffMemberOptions,
  staffOptions,
  type StaffFilter,
} from './queries';

export function useAgentProfile() {
  return useQuery(agentProfileOptions(browserApi));
}

export function useSaveAgentProfile() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: async (body: UpdateAgentProfileInput) => {
      const { data, error, response } = await browserApi.PUT('/api/v1/agents/me', { body });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(agentKeys.profile, profile);
      // Tên cũng nằm ở menu tài khoản, trang cài đặt và danh sách nhân viên.
      void queryClient.invalidateQueries({ queryKey: accountKey });
      // Bỏ bản trang công khai mà router đang giữ.
      router.refresh();
    },
  });
}

/** Đổi ảnh hồ sơ, `null` là gỡ ảnh. */
export function useSaveAgentPhoto() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: async (file: File | null) => {
      if (file) assertPhotoFile(file);
      const { data, error, response } = file
        ? await browserApi.PUT('/api/v1/agents/me/photo', photoRequest(file))
        : await browserApi.DELETE('/api/v1/agents/me/photo');
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(agentKeys.profile, profile);
      router.refresh();
    },
  });
}

export const useStaffMember = (id: string) => useQuery(staffMemberOptions(id, browserApi));

export const useStaff = (filter?: StaffFilter) =>
  useInfiniteQuery({
    ...staffOptions(browserApi, filter),
    placeholderData: keepPreviousData,
  });

/** Gỡ xác thực hai lớp của một nhân viên. Người đó nhận mail bằng ngôn ngữ đang xem. */
export function useResetStaffMfa(id: string) {
  const queryClient = useQueryClient();
  const locale = useLocale();
  return useMutation({
    mutationFn: async () => {
      const { error, response } = await browserApi.POST('/api/v1/agents/staff/{id}/mfa/reset', {
        params: { path: { id } },
        body: { locale },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    // Nút này cũng đứng ở trang tài khoản của ADMIN, nên tải lại mọi thứ đang mở. Không chờ: danh
    // sách mới bỏ nút đi, khi đó lời báo thành công sẽ không chạy.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: accountKey });
    },
  });
}

export function useChangeStaffRole(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (role: StaffRole) => {
      const { error, response } = await browserApi.PATCH('/api/v1/agents/staff/{id}', {
        params: { path: { id } },
        body: { role },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: agentKeys.staff });
    },
  });
}

/** Gỡ một người, nhà và khách của họ sang tên `transferToId`. */
export function useRemoveStaff(id: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: async (transferToId: string) => {
      const { error, response } = await browserApi.POST('/api/v1/agents/staff/{id}/remove', {
        params: { path: { id } },
        body: { transferToId },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: agentKeys.staff });
      // Bỏ bản trang công khai mà router đang giữ.
      router.refresh();
    },
  });
}

/** Người bị khoá bị đăng xuất và ẩn khỏi trang công khai. */
export function useSetStaffLocked(id: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: async (isLocked: boolean) => {
      const { error, response } = await browserApi.POST(
        isLocked ? '/api/v1/agents/staff/{id}/lock' : '/api/v1/agents/staff/{id}/unlock',
        { params: { path: { id } } },
      );
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: accountKey });
      router.refresh();
    },
  });
}

/** Người trực thay được cho `staffId`, hoặc cho chính mình. Quản lý xem hộ thì bỏ người đang xét. */
export function useCoverChoices(staffId?: string) {
  const colleagues = useQuery({ ...colleaguesOptions(browserApi), enabled: !staffId });
  const assignees = useAssignees({ enabled: Boolean(staffId) });
  const { data = [], isSuccess } = staffId ? assignees : colleagues;
  return { people: data.filter(({ id }) => id !== staffId), isSuccess };
}

/** Đặt kỳ nghỉ, `until` là `null` thì đi làm lại. Không có `id` là chính mình. */
export function useSetAway(id?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: SetAwayInput) => {
      const { error, response } = id
        ? await browserApi.PUT('/api/v1/agents/staff/{id}/away', {
            params: { path: { id } },
            body,
          })
        : await browserApi.PUT('/api/v1/agents/me/away', { body });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    // Danh sách chọn người ở chỗ khác cũng ghi ai đang nghỉ.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: accountKey }),
  });
}

export const useBrokerage = () => useQuery(brokerageOptions(browserApi));

export function useSaveBrokerage() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: async (body: UpdateBrokerageInput) => {
      const { data, error, response } = await browserApi.PUT('/api/v1/brokerages/mine', { body });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    onSuccess: (brokerage) => {
      queryClient.setQueryData(agentKeys.brokerage, brokerage);
      // Footer là của server.
      router.refresh();
    },
  });
}

export const useStaffInvites = () => useQuery(staffInvitesOptions(browserApi));

/** Mời một người, hoặc gửi lại lời mời. Mail viết bằng ngôn ngữ đang xem. */
export function useInviteStaff() {
  const queryClient = useQueryClient();
  const locale = useLocale();
  const invite = useMutation({
    mutationFn: async (input: Omit<CreateStaffInviteInput, 'locale'>) => {
      const { error, response } = await browserApi.POST('/api/v1/agents/staff/invites', {
        body: { ...input, locale },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: agentKeys.staffInvites });
    },
  });
  const status = invite.error instanceof HttpError ? invite.error.status : 0;
  const errorKey = !invite.error
    ? null
    : status === 409
      ? 'staff.inviteOnStaff'
      : status === 429
        ? 'staff.inviteTooMany'
        : 'staff.inviteError';
  return { ...invite, errorKey } as const;
}

export function useCancelStaffInvite(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error, response } = await browserApi.DELETE('/api/v1/agents/staff/invites/{id}', {
        params: { path: { id } },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: agentKeys.staffInvites });
    },
  });
}
