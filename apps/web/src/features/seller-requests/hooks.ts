'use client';

import { useEffect } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import {
  LEAD_REPLIES,
  type AssignedAgent,
  type CreateSellerRequestInput,
  type LeadReply,
  type MySale,
  type SellerRequest,
} from '@homes/shared';
import { onThreadChanged, useRefreshMs } from '@/lib/api/live';
import { useLocale } from '@/lib/use-locale';
import { patchItem, useFollowUp } from '@/lib/use-follow-up';
import { useReadOnOpen } from '@/lib/use-read-on-open';
import { inboxCountsKey, notificationsKey } from '@/lib/api/account-key';
import { SEND_ON_LEAVE, browserApi } from '@/lib/api/client';
import { HttpError, toHttpError } from '@/lib/api/http-error';
import {
  mySalesOptions,
  sellerConversationOptions,
  sellerRequestKeys,
  sellerRequestsOptions,
  type InboxFilter,
} from './queries';

/** Chủ nhà vừa viết thì chỉ tải đúng tin đang mở, không tải lại cả danh sách và ghi thêm nhật ký. */
function useLiveRequests() {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      onThreadChanged('requestId', (id) => {
        const lists = queryClient.getQueriesData<InfiniteData<{ data: SellerRequest[] }>>({
          queryKey: sellerRequestKeys.lists,
          type: 'active',
        });
        const isOpen = lists.some(([, list]) =>
          list?.pages.some(({ data }) => data.some((request) => request.id === id)),
        );
        if (!isOpen) return;
        void queryClient
          .fetchQuery(sellerConversationOptions(id, browserApi))
          .then((change) => patchItem(queryClient, sellerRequestKeys.lists, id, change))
          .catch(() => undefined);
      }),
    [queryClient],
  );
}

export function useSellerRequests(filter: InboxFilter) {
  useLiveRequests();
  return useInfiniteQuery(sellerRequestsOptions(filter, browserApi));
}

/** Người đang xem vừa mở yêu cầu này: dòng hết đậm, số chưa đọc và chuông giảm theo. */
export function useReadRequest({ id, isUnread }: SellerRequest) {
  const queryClient = useQueryClient();
  const { mutate } = useMutation({
    mutationFn: async () => {
      const { error, response } = await browserApi.PUT('/api/v1/seller-requests/{id}/read', {
        ...SEND_ON_LEAVE,
        params: { path: { id } },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => {
      patchItem(queryClient, sellerRequestKeys.lists, id, { isUnread: false });
      void queryClient.invalidateQueries({ queryKey: notificationsKey });
      return queryClient.invalidateQueries({ queryKey: inboxCountsKey });
    },
  });
  useReadOnOpen([id], isUnread, mutate);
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
  const locale = useLocale();
  const mutation = useMutation({
    mutationFn: async (input: Omit<CreateSellerRequestInput, 'locale'>) => {
      const { data, error, response } = await browserApi.POST('/api/v1/seller-requests', {
        body: { ...input, locale },
      });
      if (!response.ok) throw toHttpError(response.status, error);
      return data?.data ?? null;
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

export function useMySales() {
  return useInfiniteQuery({
    ...mySalesOptions(browserApi),
    refetchInterval: useRefreshMs(),
    refetchOnWindowFocus: true,
  });
}

type Thread = Pick<MySale, 'id' | 'replies' | 'replyCount'>;
/** Tin sau khi thêm lời vừa gửi. */
const withReply = ({ replies, replyCount }: Thread, reply: LeadReply) =>
  // Tin báo tức thời có thể đã kéo lời này về trước khi lần gửi trả lời.
  replies.some(({ id }) => id === reply.id)
    ? { replies, replyCount }
    : { replies: [reply, ...replies].slice(0, LEAD_REPLIES), replyCount: replyCount + 1 };

/** Chủ nhà viết cho agent. */
export function useWriteAsOwner(sale: MySale) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (message: string) => {
      const { data, error, response } = await browserApi.POST(
        '/api/v1/users/me/sales/{id}/replies',
        { params: { path: { id: sale.id } }, body: { message } },
      );
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    onSuccess: (reply) =>
      patchItem(queryClient, sellerRequestKeys.mine, sale.id, withReply(sale, reply)),
  });
}

/** Nhân viên viết cho chủ nhà. Việc đang chờ thành đã liên hệ. */
export function useWriteToOwner(request: SellerRequest) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (message: string) => {
      const { data, error, response } = await browserApi.POST(
        '/api/v1/seller-requests/{id}/replies',
        { params: { path: { id: request.id } }, body: { message } },
      );
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    onSuccess: (reply) => {
      patchItem(queryClient, sellerRequestKeys.lists, request.id, {
        ...withReply(request, reply),
        ...(request.status === 'new' && { status: 'contacted' }),
        isUnread: false,
      });
      return queryClient.invalidateQueries({ queryKey: inboxCountsKey });
    },
  });
}

/** Gắn căn nhà đã đăng vào yêu cầu, `null` là bỏ gắn. */
export function useSetSaleHome(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (listingId: string | null) => {
      const { data, error, response } = await browserApi.PUT('/api/v1/seller-requests/{id}/home', {
        params: { path: { id } },
        body: { listingId },
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    onSuccess: (home) => patchItem(queryClient, sellerRequestKeys.lists, id, { home }),
  });
}
