'use client';

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UpdateAgentProfileInput } from '@homes/shared';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { browserApi, photoRequest } from '@/lib/api/client';
import { toHttpError } from '@/lib/api/http-error';
import { DEFAULT_LOCALE, isLocale } from '@/lib/i18n/config';
import { assertPhotoFile } from '@/lib/photo-file';
import { agentKeys, agentProfileOptions, staffOptions } from './queries';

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

export const useStaff = () => useInfiniteQuery(staffOptions(browserApi));

/** Gỡ xác thực hai lớp của một nhân viên. Người đó nhận mail bằng ngôn ngữ đang xem. */
export function useResetStaffMfa(id: string) {
  const queryClient = useQueryClient();
  const { i18n } = useTranslation();
  const locale = isLocale(i18n.language) ? i18n.language : DEFAULT_LOCALE;
  return useMutation({
    mutationFn: async () => {
      const { error, response } = await browserApi.POST('/api/v1/agents/staff/{id}/mfa/reset', {
        params: { path: { id } },
        body: { locale },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    // Không chờ tải lại: danh sách mới bỏ nút này đi, khi đó lời báo thành công sẽ không chạy.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: agentKeys.staff });
    },
  });
}
