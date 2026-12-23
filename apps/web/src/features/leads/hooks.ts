'use client';

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { AddClientInput, AssignedAgent, ReplyTourInput, SetTourInput } from '@homes/shared';
import { inboxCountsKey } from '@/lib/api/account-key';
import { SEND_ON_LEAVE, browserApi } from '@/lib/api/client';
import { HttpError, toHttpError } from '@/lib/api/http-error';
import { downloadFile } from '@/lib/download-file';
import { useLocale } from '@/lib/use-locale';
import { patchItem, useFollowUp } from '@/lib/use-follow-up';
import {
  clientHomesOptions,
  inboxCountsOptions,
  leadKeys,
  leadsOptions,
  overviewOptions,
  sentMessagesOptions,
  toursOptions,
  visitOptions,
  type InboxFilter,
} from './queries';

export function useLeads(filter: InboxFilter) {
  return useInfiniteQuery(leadsOptions(filter, browserApi));
}

export function useTours(agentId: string | undefined) {
  return useInfiniteQuery(toursOptions(agentId, browserApi));
}

/** Khách của cả công ty thành một file CSV. Mỗi lần tải đều được ghi lại. */
export function useDownloadLeads() {
  const locale = useLocale();
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await browserApi.GET('/api/v1/leads/export', {
        params: { query: { locale } },
        // Đọc dạng chữ thì mất dấu BOM mà Excel cần.
        parseAs: 'blob',
      });
      if (!data) throw toHttpError(response.status, error);
      downloadFile('clients.csv', data);
    },
  });
}

export function useSentMessages() {
  return useInfiniteQuery(sentMessagesOptions(browserApi));
}

export function useOverview() {
  return useQuery(overviewOptions(browserApi));
}

export function useInboxCounts() {
  return useQuery(inboxCountsOptions(browserApi));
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

export function useClientHomes(text: string) {
  return useQuery({ ...clientHomesOptions(text, browserApi), placeholderData: keepPreviousData });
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
