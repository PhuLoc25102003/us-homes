'use client';

import type { SavedReply } from '@homes/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { accountKey } from '@/lib/api/account-key';
import { browserApi } from '@/lib/api/client';
import { HttpError, toHttpError } from '@/lib/api/http-error';

const KEY = [...accountKey, 'saved-replies'] as const;

/** Câu tự lưu ít đổi: mở cuộc trò chuyện là có sẵn, bấm nút thì thấy ngay. */
export function useSavedReplies() {
  return useQuery({
    queryKey: KEY,
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }): Promise<SavedReply[]> => {
      const { data, error, response } = await browserApi.GET('/api/v1/saved-replies', { signal });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

export function useSaveReply() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (text: string) => {
      const { data, error, response } = await browserApi.POST('/api/v1/saved-replies', {
        body: { text },
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
  const isFull = mutation.error instanceof HttpError && mutation.error.status === 409;
  return { ...mutation, isFull };
}

export function useRemoveSavedReply() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error, response } = await browserApi.DELETE('/api/v1/saved-replies/{id}', {
        params: { path: { id } },
      });
      // Đã xoá ở máy khác thì coi như xong.
      if (!response.ok && response.status !== 404) throw toHttpError(response.status, error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}
