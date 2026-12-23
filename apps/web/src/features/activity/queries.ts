import { infiniteQueryOptions } from '@tanstack/react-query';
import type { ActivityQuery } from '@homes/shared';
import { accountKey } from '@/lib/api/account-key';
import { toHttpError } from '@/lib/api/http-error';
import type { Api } from '@/lib/api/types';

export type ActivityFilter = Pick<ActivityQuery, 'type' | 'personId'>;

const activityKeys = {
  list: (filter: ActivityFilter) => [...accountKey, 'activity', filter] as const,
  /** Nằm dưới khoá của các nhà đang quản lý, để sửa nhà hay ảnh xong thì lịch sử tải lại theo. */
  listing: (id: string) => [...accountKey, 'homes', 'activity', id] as const,
};

/** Việc đã làm trong công ty, hoặc cả trang với ADMIN. Luôn hỏi lại khi mở. */
export function activityOptions(filter: ActivityFilter, api: Api) {
  return infiniteQueryOptions({
    queryKey: activityKeys.list(filter),
    staleTime: 0,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error, response } = await api.GET('/api/v1/activity', {
        params: { query: { ...filter, cursor: pageParam } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}

export function listingActivityOptions(id: string, api: Api) {
  return infiniteQueryOptions({
    queryKey: activityKeys.listing(id),
    staleTime: 0,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error, response } = await api.GET('/api/v1/listings/{id}/activity', {
        params: { path: { id }, query: { cursor: pageParam, limit: 10 } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}
