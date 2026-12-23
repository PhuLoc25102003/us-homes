import type { InboxQuery } from '@homes/shared';
import { infiniteQueryOptions } from '@tanstack/react-query';
import { accountKey } from '@/lib/api/account-key';
import { toHttpError } from '@/lib/api/http-error';
import type { Api } from '@/lib/api/types';

/** `text`: chữ đang tìm, chỉ gửi trong thân request vì là dữ liệu cá nhân. */
export type InboxFilter = Pick<InboxQuery, 'status' | 'agentId' | 'due'> & { text?: string };

export const sellerRequestKeys = { lists: [...accountKey, 'seller-requests'] as const };

export function sellerRequestsOptions({ text, ...filter }: InboxFilter, api: Api) {
  return infiniteQueryOptions({
    queryKey: [...sellerRequestKeys.lists, text ?? '', filter],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const query = { ...filter, cursor: pageParam };
      const { data, error, response } = text
        ? await api.POST('/api/v1/seller-requests/search', { body: { ...query, text }, signal })
        : await api.GET('/api/v1/seller-requests', { params: { query }, signal });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}
