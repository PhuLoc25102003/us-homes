import type { InboxQuery } from '@homes/shared';
import { infiniteQueryOptions } from '@tanstack/react-query';
import { accountKey } from '@/lib/api/account-key';
import { toHttpError } from '@/lib/api/http-error';
import type { Api } from '@/lib/api/types';

export type InboxFilter = Pick<InboxQuery, 'status' | 'agentId'>;

export const sellerRequestKeys = { lists: [...accountKey, 'seller-requests'] as const };

export function sellerRequestsOptions(filter: InboxFilter, api: Api) {
  return infiniteQueryOptions({
    queryKey: [...sellerRequestKeys.lists, filter],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error, response } = await api.GET('/api/v1/seller-requests', {
        params: { query: { ...filter, cursor: pageParam } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}
