import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import type { ListingFilters } from '@homes/shared';
import { toHttpError } from '@/lib/api/http-error';
import type { Api } from '@/lib/api/types';

/** Mọi key của listing đi qua đây để invalidate đúng chỗ. */
export const listingKeys = {
  all: ['listings'] as const,
  search: (filters: ListingFilters) => [...listingKeys.all, 'search', filters] as const,
  detail: (id: string) => [...listingKeys.all, 'detail', id] as const,
  saved: ['saved-homes'] as const,
};

/**
 * Mỗi tài nguyên một hàm `queryOptions`, dùng chung cho `useQuery`, `prefetchQuery` ở server và
 * `ensureQueryData`. Cấm tự viết `queryKey` trong component: tránh gọi trùng một API bằng hai key.
 * `api` được truyền vào để cùng một hàm chạy được ở server (client cache) và trình duyệt (cookie).
 */
export function listingsInfiniteOptions(filters: ListingFilters, api: Api) {
  return infiniteQueryOptions({
    queryKey: listingKeys.search(filters),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error, response } = await api.GET('/api/v1/listings', {
        params: { query: { ...filters, cursor: pageParam } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}

export function listingDetailOptions(id: string, api: Api) {
  return queryOptions({
    queryKey: listingKeys.detail(id),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/listings/{id}', {
        params: { path: { id } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

export function savedHomesOptions(api: Api) {
  return queryOptions({
    queryKey: listingKeys.saved,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/saved-homes', { signal });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}
