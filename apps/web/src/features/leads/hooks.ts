'use client';

import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import type { AssignedAgent } from '@homes/shared';
import { SEND_ON_LEAVE, browserApi } from '@/lib/api/client';
import { toHttpError } from '@/lib/api/http-error';
import { downloadFile } from '@/lib/download-file';
import { useLocale } from '@/lib/use-locale';
import { useFollowUp } from '@/lib/use-follow-up';
import {
  inboxCountsOptions,
  leadKeys,
  leadsOptions,
  overviewOptions,
  sentMessagesOptions,
  toursOptions,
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
