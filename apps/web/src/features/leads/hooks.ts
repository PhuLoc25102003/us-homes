'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { LeadStatus } from '@homes/shared';
import { browserApi } from '@/lib/api/client';
import { toHttpError } from '@/lib/api/http-error';
import { useFollowUp } from '@/lib/use-follow-up';
import { inboxCountsOptions, leadKeys, leadsOptions } from './queries';

export function useLeads(status?: LeadStatus) {
  return useInfiniteQuery(leadsOptions(status, browserApi));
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
