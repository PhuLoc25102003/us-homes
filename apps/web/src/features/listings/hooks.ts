'use client';

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { ERROR_CODES } from '@homes/shared';
import type {
  CreateLeadInput,
  CreateListingInput,
  ListingCard,
  ListingFilters,
  ListingStatus,
  UpdateListingInput,
} from '@homes/shared';
import { browserApi } from '@/lib/api/client';
import { HttpError, toHttpError } from '@/lib/api/http-error';
import {
  listingDetailOptions,
  listingKeys,
  listingsInfiniteOptions,
  managedListingOptions,
  managedListingsOptions,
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

/** `select` trả boolean, nên nút chỉ render lại khi trạng thái của chính nhà đó đổi. */
function useIsSaved(listingId: string) {
  const { data = false } = useQuery({
    ...savedHomesOptions(browserApi),
    retry: false,
    select: (homes) => homes.some((home) => home.id === listingId),
  });
  return data;
}

/** Hàm nạp sẵn dữ liệu trang chi tiết, gọi khi rê chuột hoặc focus vào card. */
export function usePrefetchListing() {
  const queryClient = useQueryClient();
  return (id: string) => void queryClient.prefetchQuery(listingDetailOptions(id, browserApi));
}

/**
 * Lưu hoặc bỏ lưu một nhà: cập nhật danh sách ngay (optimistic), lỗi thì hoàn lại rồi gọi
 * `onFailed`. `needsLogin` đúng khi lỗi vì chưa đăng nhập.
 */
export function useToggleSaved(
  listing: ListingCard,
  onFailed: (reason: { needsLogin: boolean }) => void,
) {
  const queryClient = useQueryClient();
  const isSaved = useIsSaved(listing.id);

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
    onError: (error, _next, context) => {
      // Chưa từng tải được danh sách (khách): `setQueryData(undefined)` không xoá được bản tạm.
      if (context?.previous) queryClient.setQueryData(listingKeys.saved, context.previous);
      else void queryClient.resetQueries({ queryKey: listingKeys.saved });
      onFailed({ needsLogin: error instanceof HttpError && error.status === 401 });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: listingKeys.saved }),
  });

  return { isSaved, toggle: () => mutation.mutate(!isSaved), pending: mutation.isPending };
}

export function useManagedListings(status: ListingStatus | null) {
  return useInfiniteQuery({
    ...managedListingsOptions(status, browserApi),
    placeholderData: keepPreviousData,
  });
}

export function useManagedListing(id: string) {
  return useQuery(managedListingOptions(id, browserApi));
}

/** Nhà vừa đổi: tải lại mọi danh sách, và bỏ bản trang công khai mà router đang giữ. */
function useRefreshListings() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return () => {
    queryClient.removeQueries({ queryKey: listingKeys.all, type: 'inactive' });
    router.refresh();
    return queryClient.invalidateQueries({ queryKey: listingKeys.managed });
  };
}

export type SaveListingInput =
  { id: null; values: CreateListingInput } | { id: string; values: UpdateListingInput };

/** Thêm nhà khi `id` là `null`, ngược lại sửa nhà đó. */
export function useSaveListing() {
  const refresh = useRefreshListings();
  const mutation = useMutation({
    mutationFn: async ({ id, values }: SaveListingInput) => {
      const { error, response } =
        id === null
          ? await browserApi.POST('/api/v1/listings', { body: values })
          : await browserApi.PATCH('/api/v1/listings/{id}', {
              params: { path: { id } },
              body: values,
            });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: refresh,
  });
  /** API không tìm ra địa chỉ trên bản đồ, người dùng cần nhập toạ độ. */
  const isNotLocated =
    mutation.error instanceof HttpError && mutation.error.code === ERROR_CODES.ADDRESS_NOT_LOCATED;
  return { ...mutation, isNotLocated };
}

export function useRemoveListing(id: string) {
  const refresh = useRefreshListings();
  return useMutation({
    mutationFn: async () => {
      const { error, response } = await browserApi.DELETE('/api/v1/listings/{id}', {
        params: { path: { id } },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: refresh,
  });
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
