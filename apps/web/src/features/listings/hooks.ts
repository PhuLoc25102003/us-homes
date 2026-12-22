'use client';

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { CreateLeadInput, ListingCard, ListingFilters } from '@homes/shared';
import { browserApi } from '@/lib/api/client';
import { HttpError, toHttpError } from '@/lib/api/http-error';
import {
  listingDetailOptions,
  listingKeys,
  listingsInfiniteOptions,
  savedHomesOptions,
} from './queries';

/** Đổi bộ lọc không làm mất danh sách cũ, chỉ mờ đi trong lúc tải bản mới. */
export function useListingsSearch(filters: ListingFilters) {
  return useInfiniteQuery({
    ...listingsInfiniteOptions(filters, browserApi),
    placeholderData: keepPreviousData,
  });
}

export function useSavedHomes() {
  return useQuery({ ...savedHomesOptions(browserApi), retry: false });
}

/** Hàm nạp sẵn dữ liệu trang chi tiết, gọi khi rê chuột hoặc focus vào card. */
export function usePrefetchListing() {
  const queryClient = useQueryClient();
  return (id: string) => void queryClient.prefetchQuery(listingDetailOptions(id, browserApi));
}

/** Lưu hoặc bỏ lưu một nhà: cập nhật danh sách ngay (optimistic), lỗi thì hoàn lại. */
export function useToggleSaved(listing: ListingCard) {
  const queryClient = useQueryClient();
  const saved = useSavedHomes();
  const isSaved = saved.data?.some((home) => home.id === listing.id) ?? false;

  const mutation = useMutation({
    mutationFn: async (nextSaved: boolean) => {
      const params = { params: { path: { listingId: listing.id } } };
      const { error, response } = nextSaved
        ? await browserApi.PUT('/api/v1/saved-homes/{listingId}', params)
        : await browserApi.DELETE('/api/v1/saved-homes/{listingId}', params);
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onMutate: async (nextSaved) => {
      await queryClient.cancelQueries({ queryKey: listingKeys.saved });
      const previous = queryClient.getQueryData<ListingCard[]>(listingKeys.saved);
      queryClient.setQueryData<ListingCard[]>(listingKeys.saved, (current = []) =>
        nextSaved ? [listing, ...current] : current.filter((home) => home.id !== listing.id),
      );
      return { previous };
    },
    onError: (_error, _next, context) =>
      queryClient.setQueryData(listingKeys.saved, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: listingKeys.saved }),
  });

  return { isSaved, toggle: () => mutation.mutate(!isSaved), pending: mutation.isPending };
}

export function useCreateLead() {
  const mutation = useMutation({
    mutationFn: async (input: CreateLeadInput) => {
      const { error, response } = await browserApi.POST('/api/v1/leads', { body: input });
      if (!response.ok) throw toHttpError(response.status, error);
    },
  });
  /** Gửi quá nhiều lần trong thời gian ngắn, cần thông báo khác lỗi thường. */
  const isRateLimited = mutation.error instanceof HttpError && mutation.error.status === 429;
  return { ...mutation, isRateLimited };
}
