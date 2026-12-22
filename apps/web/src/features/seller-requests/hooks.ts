'use client';

import { useInfiniteQuery, useMutation } from '@tanstack/react-query';
import type { CreateSellerRequestInput } from '@homes/shared';
import { browserApi } from '@/lib/api/client';
import { HttpError, toHttpError } from '@/lib/api/http-error';
import { sellerRequestsOptions } from './queries';

export function useSellerRequests() {
  return useInfiniteQuery(sellerRequestsOptions(browserApi));
}

export function useCreateSellerRequest() {
  const mutation = useMutation({
    mutationFn: async (input: CreateSellerRequestInput) => {
      const { error, response } = await browserApi.POST('/api/v1/seller-requests', { body: input });
      if (!response.ok) throw toHttpError(response.status, error);
    },
  });
  /** Gửi quá nhiều lần trong thời gian ngắn, cần thông báo khác lỗi thường. */
  const isRateLimited = mutation.error instanceof HttpError && mutation.error.status === 429;
  return { ...mutation, isRateLimited };
}
