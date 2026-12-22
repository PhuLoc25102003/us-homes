'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UpdateAgentProfileInput } from '@homes/shared';
import { useRouter } from 'next/navigation';
import { browserApi } from '@/lib/api/client';
import { toHttpError } from '@/lib/api/http-error';
import { agentKeys, agentProfileOptions } from './queries';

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
