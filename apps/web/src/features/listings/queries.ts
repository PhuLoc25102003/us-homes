import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import type { ListingFilters, ListingStatus } from '@homes/shared';
import { accountKey } from '@/lib/api/account-key';
import { toHttpError } from '@/lib/api/http-error';
import { orNull } from '@/lib/api/or-null';
import type { Api } from '@/lib/api/types';

/** Mọi key của listing đi qua đây để invalidate đúng chỗ. */
export const listingKeys = {
  all: ['listings'] as const,
  search: (filters: ListingFilters) => [...listingKeys.all, 'search', filters] as const,
  detail: (id: string) => [...listingKeys.all, 'detail', id] as const,
  saved: ['saved-homes'] as const,
  managed: [...accountKey, 'homes'] as const,
  managedList: (status: ListingStatus | null) => [...listingKeys.managed, 'list', status] as const,
  managedDetail: (id: string) => [...listingKeys.managed, 'detail', id] as const,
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

/** Nhà trong trang quản lý. `status` là `null` thì lấy mọi trạng thái. */
export function managedListingsOptions(status: ListingStatus | null, api: Api) {
  return infiniteQueryOptions({
    queryKey: listingKeys.managedList(status),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error, response } = await api.GET('/api/v1/listings/managed', {
        params: { query: { status: status ?? undefined, cursor: pageParam } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}

export function managedListingOptions(id: string, api: Api) {
  return queryOptions({
    queryKey: listingKeys.managedDetail(id),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/listings/managed/{id}', {
        params: { path: { id } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

/** Số nhà ở phần "Nhà mới nhất" của trang chủ. */
const NEWEST_COUNT = 3;

/** Dữ liệu trang chủ, gọi ở server. Phần nào không tải được thì là `null`. */
export async function fetchHomePage(api: Api) {
  const [featured, newest, areas] = await Promise.all([
    orNull(api.GET('/api/v1/listings/featured')),
    // Lấy dư một nhà để bỏ căn đã nằm ở đầu trang.
    orNull(
      api.GET('/api/v1/listings', {
        params: { query: { status: 'active', sort: 'newest', limit: NEWEST_COUNT + 1 } },
      }),
    ),
    orNull(api.GET('/api/v1/listings/areas')),
  ]);
  const top = featured?.data ?? null;
  return {
    featured: top,
    newest: newest
      ? newest.data.filter((home) => home.id !== top?.home.id).slice(0, NEWEST_COUNT)
      : null,
    areas: areas?.data ?? [],
    totalHomes: areas?.meta.totalHomes ?? null,
  };
}
