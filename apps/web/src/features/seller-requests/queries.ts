import type { InboxQuery } from '@homes/shared';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { accountKey, mySalesKey } from '@/lib/api/account-key';
import { toHttpError } from '@/lib/api/http-error';
import type { Api } from '@/lib/api/types';

/** `text`: chữ đang tìm, chỉ gửi trong thân request vì là dữ liệu cá nhân. */
export type InboxFilter = Pick<InboxQuery, 'status' | 'agentId' | 'due'> & { text?: string };

export const sellerRequestKeys = {
  lists: [...accountKey, 'seller-requests'] as const,
  mine: mySalesKey,
};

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

/** Lời nhắn, trạng thái và căn nhà của một yêu cầu đang mở. */
export function sellerConversationOptions(id: string, api: Api) {
  return queryOptions({
    queryKey: [...accountKey, 'seller-conversation', id],
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/seller-requests/{id}/conversation', {
        params: { path: { id } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

/** Nhà mình đang muốn bán. */
export function mySalesOptions(api: Api) {
  return infiniteQueryOptions({
    queryKey: sellerRequestKeys.mine,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error, response } = await api.GET('/api/v1/users/me/sales', {
        params: { query: { cursor: pageParam } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}
