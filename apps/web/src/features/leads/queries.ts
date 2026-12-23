import type { InboxCounts, InboxQuery } from '@homes/shared';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { accountKey, inboxCountsKey } from '@/lib/api/account-key';
import { toHttpError } from '@/lib/api/http-error';
import type { Api } from '@/lib/api/types';

export type InboxFilter = Pick<InboxQuery, 'status' | 'agentId'>;

export const leadKeys = {
  lists: [...accountKey, 'leads'] as const,
  sent: [...accountKey, 'sent-messages'] as const,
};

export function leadsOptions(filter: InboxFilter, api: Api) {
  return infiniteQueryOptions({
    queryKey: [...leadKeys.lists, filter],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error, response } = await api.GET('/api/v1/leads', {
        params: { query: { ...filter, cursor: pageParam } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}

/** Tin mình đã gửi cho agent, bằng email đã xác minh. */
export function sentMessagesOptions(api: Api) {
  return infiniteQueryOptions({
    queryKey: leadKeys.sent,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error, response } = await api.GET('/api/v1/users/me/messages', {
        params: { query: { cursor: pageParam } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}

/** Số tin chưa ai trả lời. Không ghi nhật ký vì không có dữ liệu của khách. */
export function inboxCountsOptions(api: Api) {
  return queryOptions({
    queryKey: inboxCountsKey,
    queryFn: async (): Promise<InboxCounts> => {
      const { data, error, response } = await api.GET('/api/v1/leads/counts');
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    retry: false,
  });
}
