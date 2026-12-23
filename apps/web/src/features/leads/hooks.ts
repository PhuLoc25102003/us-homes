'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { AssignedAgent } from '@homes/shared';
import { browserApi } from '@/lib/api/client';
import { toHttpError } from '@/lib/api/http-error';
import { useFollowUp } from '@/lib/use-follow-up';
import {
  inboxCountsOptions,
  leadKeys,
  leadsOptions,
  sentMessagesOptions,
  type InboxFilter,
} from './queries';

export function useLeads(filter: InboxFilter) {
  return useInfiniteQuery(leadsOptions(filter, browserApi));
}

export function useSentMessages() {
  return useInfiniteQuery(sentMessagesOptions(browserApi));
}

export function useInboxCounts() {
  return useQuery(inboxCountsOptions(browserApi));
}

export function useLeadFollowUp(id: string) {
  return useFollowUp(id, leadKeys.lists, async (body) => {
    const { error, response } = await browserApi.PATCH('/api/v1/leads/{id}', {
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
      params: { path: { id } },
      body: { agentId: agent.id },
    });
    if (!response.ok) throw toHttpError(response.status, error);
  });
}
