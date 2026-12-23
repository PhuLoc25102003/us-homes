'use client';

import { useInfiniteQuery, useMutation } from '@tanstack/react-query';
import type { AssignedAgent, CreateSellerRequestInput } from '@homes/shared';
import { useFollowUp } from '@/lib/use-follow-up';
import { SEND_ON_LEAVE, browserApi } from '@/lib/api/client';
import { HttpError, toHttpError } from '@/lib/api/http-error';
import { sellerRequestKeys, sellerRequestsOptions, type InboxFilter } from './queries';

export function useSellerRequests(filter: InboxFilter) {
  return useInfiniteQuery(sellerRequestsOptions(filter, browserApi));
}

export function useSellerRequestFollowUp(id: string) {
  return useFollowUp(id, sellerRequestKeys.lists, async (body) => {
    const { error, response } = await browserApi.PATCH('/api/v1/seller-requests/{id}', {
      ...SEND_ON_LEAVE,
      params: { path: { id } },
      body,
    });
    if (!response.ok) throw toHttpError(response.status, error);
  });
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

/** Người khác vừa nhận mất. */
export const isGone = (error: unknown) => error instanceof HttpError && error.status === 404;

export function useAssignSellerRequest(id: string) {
  return useFollowUp<{ agent: AssignedAgent }>(id, sellerRequestKeys.lists, async ({ agent }) => {
    const { error, response } = await browserApi.PUT('/api/v1/seller-requests/{id}/agent', {
      ...SEND_ON_LEAVE,
      params: { path: { id } },
      body: { agentId: agent?.id ?? null },
    });
    if (!response.ok) throw toHttpError(response.status, error);
  });
}
