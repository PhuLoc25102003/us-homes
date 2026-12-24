'use client';

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import {
  LEAD_REPLIES,
  type AddClientInput,
  type AssignedAgent,
  type CreateHomeSetInput,
  type Lead,
  type ListingStatus,
  type ReplyTourInput,
  type SetTourInput,
} from '@homes/shared';
import { inboxCountsKey } from '@/lib/api/account-key';
import { SEND_ON_LEAVE, browserApi } from '@/lib/api/client';
import { HttpError, toHttpError } from '@/lib/api/http-error';
import { downloadFile } from '@/lib/download-file';
import { useLocale } from '@/lib/use-locale';
import { patchItem, useFollowUp } from '@/lib/use-follow-up';
import {
  clientHomesOptions,
  clientOptions,
  homeSetsOptions,
  inboxCountsOptions,
  leadKeys,
  leadsOptions,
  overviewOptions,
  sentMessagesOptions,
  toursOptions,
  visitOptions,
  type InboxFilter,
} from './queries';

const NEW_MAIL_MS = 20_000;

export function useLeads(filter: InboxFilter) {
  return useInfiniteQuery(leadsOptions(filter, browserApi));
}

export function useTours(agentId: string | undefined) {
  return useInfiniteQuery(toursOptions(agentId, browserApi));
}

/** Tải lại các danh sách tin đang mở. */
export function useReloadLists(listsKey: QueryKey) {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: listsKey });
}

/** Khách của cả công ty thành một file Excel. Mỗi lần tải đều được ghi lại. */
export function useDownloadLeads() {
  const locale = useLocale();
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await browserApi.GET('/api/v1/leads/export', {
        params: { query: { locale, format: 'xlsx' } },
        parseAs: 'blob',
      });
      if (!data) throw toHttpError(response.status, error);
      downloadFile('clients.xlsx', data);
    },
  });
}

export function useSentMessages() {
  return useInfiniteQuery({
    ...sentMessagesOptions(browserApi),
    refetchInterval: NEW_MAIL_MS,
    refetchOnWindowFocus: true,
  });
}

export function useOverview() {
  return useQuery(overviewOptions(browserApi));
}

/** Tự hỏi lại khi tab đang mở. Chỉ là vài con số, nên hỏi thường xuyên mà không ghi nhật ký. */
export function useInboxCounts() {
  return useQuery({
    ...inboxCountsOptions(browserApi),
    refetchInterval: NEW_MAIL_MS,
    refetchOnWindowFocus: true,
  });
}

export function useLeadFollowUp(id: string) {
  return useFollowUp(id, leadKeys.lists, async (body) => {
    const { error, response } = await browserApi.PATCH('/api/v1/leads/{id}', {
      ...SEND_ON_LEAVE,
      params: { path: { id } },
      body,
    });
    if (!response.ok) throw toHttpError(response.status, error);
  });
}

export function useAssignLead(id: string) {
  return useFollowUp<{ agent: AssignedAgent }>(id, leadKeys.lists, async ({ agent }) => {
    // Khách luôn phải có người phụ trách.
    if (!agent) return;
    const { error, response } = await browserApi.PUT('/api/v1/leads/{id}/agent', {
      ...SEND_ON_LEAVE,
      params: { path: { id } },
      body: { agentId: agent.id },
    });
    if (!response.ok) throw toHttpError(response.status, error);
  });
}

export function useClientHomes(text: string, status?: ListingStatus) {
  return useQuery({
    ...clientHomesOptions(text, status, browserApi),
    placeholderData: keepPreviousData,
  });
}

/** Thêm khách bằng tay, rồi tải lại hộp thư để thấy khách vừa thêm. */
export function useAddClient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: AddClientInput) => {
      const { error, response } = await browserApi.POST('/api/v1/leads/clients', { body: input });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: leadKeys.lists }),
  });
}

/** Chốt giờ xem nhà. Tin nằm yên trong danh sách đang lọc, dù trạng thái đã đổi. */
export function useSetTour(id: string) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (input: SetTourInput) => {
      const { data, error, response } = await browserApi.PUT('/api/v1/leads/{id}/tour', {
        params: { path: { id } },
        body: input,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    onSuccess: ({ tour }) => {
      patchItem(queryClient, leadKeys.lists, id, { tour, status: 'contacted' });
      return queryClient.invalidateQueries({ queryKey: inboxCountsKey });
    },
  });
  const isWrongTime = mutation.error instanceof HttpError && mutation.error.status === 422;
  return { ...mutation, isWrongTime };
}

/** Gửi mail cho khách từ web. Gửi xong thì lời vừa gửi hiện ngay cạnh tin. */
export function useReplyLead({ id, status, replies, replyCount }: Lead) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (message: string) => {
      const { data, error, response } = await browserApi.POST('/api/v1/leads/{id}/replies', {
        params: { path: { id } },
        body: { message },
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    onSuccess: (reply) => {
      patchItem(queryClient, leadKeys.lists, id, {
        status: status === 'new' ? 'contacted' : status,
        replies: [reply, ...replies].slice(0, LEAD_REPLIES),
        replyCount: replyCount + 1,
      });
      return queryClient.invalidateQueries({ queryKey: inboxCountsKey });
    },
  });
}

export function useClient(id: string) {
  const client = useQuery(clientOptions(id, browserApi));
  const isMissing = client.error instanceof HttpError && client.error.status === 404;
  return { ...client, isMissing } as const;
}

export function useHomeSets(clientId: string) {
  return useInfiniteQuery(homeSetsOptions(clientId, browserApi));
}

/** Gửi khách một bộ nhà. Trả mã trong link, chỉ có một lần này. */
export function useSendHomes(clientId: string) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (input: CreateHomeSetInput) => {
      const { data, error, response } = await browserApi.POST('/api/v1/leads/{id}/home-sets', {
        params: { path: { id: clientId } },
        body: input,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    onSuccess: () => {
      patchItem(queryClient, leadKeys.lists, clientId, { status: 'contacted' });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: leadKeys.homeSets(clientId) }),
        queryClient.invalidateQueries({ queryKey: inboxCountsKey }),
      ]);
    },
  });
  /** Có căn vừa bán hoặc vừa gỡ trong lúc chọn. */
  const isHomeGone = mutation.error instanceof HttpError && mutation.error.status === 404;
  return { ...mutation, isHomeGone };
}

export function useVisit(token: string) {
  const visit = useQuery(visitOptions(token, browserApi));
  // Thiếu mã hay mã hỏng thì API cũng trả 400.
  const isLinkInvalid = visit.error instanceof HttpError && visit.error.status === 400;
  return { ...visit, isLinkInvalid } as const;
}

export function useReplyVisit(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: Omit<ReplyTourInput, 'token'>) => {
      const { data, error, response } = await browserApi.POST('/api/v1/visit/reply', {
        body: { ...input, token },
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    onSuccess: (visit) => queryClient.setQueryData(leadKeys.visit(token), visit),
  });
}
