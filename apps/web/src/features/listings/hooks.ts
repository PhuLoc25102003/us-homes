'use client';

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useMutationState,
  useQuery,
  useQueries,
  useQueryClient,
} from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  countedHomes,
  nearbyArea,
  recentSearches,
  seenHomes,
  type NearbyArea,
} from './local-homes';
import { pickHomes, startPlace, usualPlace, utcOffsetHours, withoutRepeats } from './nearby';
import type { ManagedFilter } from './search-params';
import { ERROR_CODES, hasVisit, roughPointSchema } from '@homes/shared';
import type {
  Bbox,
  BulkListingsInput,
  CreateLeadInput,
  CreateListingInput,
  CreateOpenHouseInput,
  HomeOpinion,
  ImportListingsInput,
  ImportResult,
  ListingArea,
  ListingCard,
  ListingFilters,
  ManagedPhoto,
  SavedHome,
  SavedSearchFilters,
  UpdateListingInput,
  Visit,
} from '@homes/shared';
import { downloadFile } from '@/lib/download-file';
import { SEND_ON_LEAVE, browserApi, photoRequest } from '@/lib/api/client';
import { useLocale } from '@/lib/use-locale';
import { meOptions } from '@/lib/api/me';
import { useMe } from '@/lib/use-me';
import { HttpError, toHttpError } from '@/lib/api/http-error';
import { assertPhotoFile, releasePreview } from '@/lib/photo-file';
import {
  areasOptions,
  boundaryOptions,
  countOptions,
  interestsOptions,
  listingDetailOptions,
  listingKeys,
  listingsInfiniteOptions,
  moreAgentHomesOptions,
  listingsInMapOptions,
  managedListingOptions,
  managedListingsOptions,
  nearbyHomesOptions,
  savedHomesOptions,
  savedSearchesOptions,
  openHousesOptions,
  canUploadPhotosOptions,
  photosOptions,
  priceEmailOptions,
  relaxOptions,
  homeOfferOptions,
  homeReportOptions,
  saleReportOptions,
  reportLinkOptions,
  searchGroupHomesOptions,
  searchGroupOfferOptions,
  searchGroupOptions,
} from './queries';

/** Gợi ý nơi tìm. Không tải được thì khách vẫn gõ tay được, nên không cần báo lỗi. */
export function useAreas() {
  return useQuery(areasOptions(browserApi));
}

/** Khung ôm cả nước Mỹ, gồm Alaska và Hawaii. */
const COUNTRY: Bbox = [-180, 15, -60, 72];

const SORTERS: Record<ListingFilters['sort'], (a: ListingCard, b: ListingCard) => number> = {
  newest: () => 0,
  price_asc: (a, b) => a.priceUsd - b.priceUsd,
  price_desc: (a, b) => b.priceUsd - a.priceUsd,
};

/** Kéo bản đồ có thể ra tới 200 nhà. Dựng hết thẻ có ảnh một lượt thì trang đứng hình. */
const CARDS_PER_STEP = 24;

/**
 * Kết quả tìm nhà: theo bộ lọc và phân trang, hoặc theo khung bản đồ khi có `bbox`. Đổi điều kiện
 * không làm mất danh sách cũ, chỉ mờ đi trong lúc tải bản mới. `homes` là `undefined` khi chưa có gì.
 */
export function useHomeSearch(filters: ListingFilters, bbox: Bbox | null, hasMap: boolean) {
  const list = useInfiniteQuery({
    ...listingsInfiniteOptions(filters, browserApi),
    enabled: bbox === null,
    placeholderData: keepPreviousData,
  });
  const area = useQuery({
    ...listingsInMapOptions(filters, bbox, browserApi),
    placeholderData: keepPreviousData,
  });
  // Chưa kéo bản đồ thì vẫn chấm nhà của cả nước, không chỉ những căn danh sách đã tải.
  const country = useQuery({
    ...listingsInMapOptions(filters, bbox ? null : COUNTRY, browserApi),
    enabled: hasMap && bbox === null,
    placeholderData: keepPreviousData,
  });
  const [opened, setOpened] = useState({ area: '', cards: CARDS_PER_STEP });
  const areaKey = JSON.stringify([filters, bbox]);
  const cards = opened.area === areaKey ? opened.cards : CARDS_PER_STEP;
  const listed = list.data?.pages.flatMap((page) => page.data);
  if (bbox) {
    const sorted = area.data ? [...area.data].sort(SORTERS[filters.sort]) : listed;
    return {
      homes: sorted?.slice(0, cards),
      pins: area.data ?? listed ?? [],
      isError: area.isError,
      isStale: area.isPlaceholderData || area.isPending,
      refetch: () => void area.refetch(),
      more:
        sorted && sorted.length > cards
          ? {
              isLoading: false,
              isError: false,
              load: () => setOpened({ area: areaKey, cards: cards + CARDS_PER_STEP }),
            }
          : null,
    };
  }
  return {
    homes: listed,
    pins: country.data ?? listed ?? [],
    isError: list.isError,
    isStale: list.isPlaceholderData,
    refetch: () => void list.refetch(),
    more: list.hasNextPage
      ? {
          isLoading: list.isFetchingNextPage,
          isError: list.isFetchNextPageError,
          load: () => void list.fetchNextPage({ cancelRefetch: false }),
        }
      : null,
  };
}

/** Số nhà khớp mọi điều kiện. `undefined` khi chưa biết: chỗ hiện số tự có câu thay thế. */
export function useHomeCount(filters: ListingFilters, bbox: Bbox | null) {
  const { data } = useQuery({
    ...countOptions(filters, bbox, browserApi),
    placeholderData: keepPreviousData,
  });
  return data;
}

/** Ranh giới của nơi đang tìm. Không có hoặc không tải được thì bản đồ chỉ thiếu đường viền. */
export function useBoundary({ state, city, zip }: ListingFilters, isEnabled: boolean) {
  const { data = null } = useQuery({
    ...boundaryOptions({ state, city, zip }, browserApi),
    enabled: isEnabled && Boolean(zip || state),
    retry: false,
  });
  return data;
}

/** Nhà tiếp theo của một agent. Chỉ tải khi khách lướt gần tới hoặc bấm xem thêm. */
export function useMoreAgentHomes(agentId: string, after: string) {
  return useInfiniteQuery({ ...moreAgentHomesOptions(agentId, after, browserApi), enabled: false });
}

/** Gợi ý bỏ điều kiện nào. Không tải được thì khách vẫn còn nút xoá hết, nên không cần báo lỗi. */
export function useRelaxedFilters(filters: ListingFilters, bbox: Bbox | null) {
  return useQuery(relaxOptions(filters, bbox, browserApi));
}

export function useSavedHomes() {
  return useQuery({ ...savedHomesOptions(browserApi), retry: false });
}

/**
 * `select` trả boolean, nên nút chỉ render lại khi trạng thái của chính nhà đó đổi. Khách chưa đăng nhập
 * thì không gọi API: chắc chắn chưa lưu nhà nào.
 */
export function useIsSaved(listingId: string) {
  const { data: isLoggedIn } = useQuery({ ...meOptions(browserApi), select: Boolean });
  const { data = false } = useQuery({
    ...savedHomesOptions(browserApi),
    enabled: isLoggedIn === true,
    retry: false,
    select: (homes) => homes.some((home) => home.id === listingId),
  });
  return data;
}

const RECENT_HOMES = 6;

/** Nhà vừa xem, đọc lại từ API để giá luôn đúng. Nhà đã gỡ thì tự biến mất khỏi danh sách. */
export function useRecentHomes(): ListingCard[] {
  const ids = seenHomes.useIds().slice(0, RECENT_HOMES);
  return useQueries({
    queries: ids.map((id) => listingDetailOptions(id, browserApi)),
    combine: (results) => results.flatMap(({ data }) => (data ? [data] : [])),
  });
}

/** Nhớ lần tìm này trên máy của khách, để trang chủ gợi ý đúng nơi và đúng tầm giá. */
export function useRememberSearch(filters: ListingFilters) {
  const text = JSON.stringify(filters);
  useEffect(() => recentSearches.add(JSON.parse(text)), [text]);
}

const readLocal = () => ({
  seenIds: seenHomes.read().slice(0, RECENT_HOMES),
  searches: recentSearches.read(),
});

/**
 * Nhà gợi ý cho riêng khách, không cần họ chọn gì. Nơi tìm lấy theo thứ tự: nơi khách tự chọn, nơi họ
 * hay xem, rồi thành phố nhiều nhà nhất cùng múi giờ trong `areas`. Việc xếp làm ở trình duyệt: máy chủ
 * chỉ nhận một nơi, không biết khách thích gì.
 */
export function useNearbyHomes(areas: ListingArea[], below: string[] = []) {
  const queryClient = useQueryClient();
  const chosen = nearbyArea.useArea();
  const me = useMe();
  const hasSeen = seenHomes.useIds().length > 0;
  const hasSearched = recentSearches.useHasAny();
  // Không đợi biết khách là ai: phần lớn chưa đăng nhập, nên đoán theo máy này rồi hỏi nhà luôn. Hoá ra
  // có tài khoản thì đọc lại với những gì họ đã lưu.
  const interests = useQuery(interestsOptions(me.data?.id ?? null, readLocal, browserApi));
  const { area, source } = pickArea();
  const nearby = useQuery(nearbyHomesOptions(area, browserApi));
  return {
    // Chưa biết khách là ai thì chưa nói tên nơi đang đoán, kẻo lát sau đổi sang nơi khác.
    area: me.isPending && !chosen ? null : area,
    source,
    isPending: me.isPending || interests.isPending || (area !== null && nearby.isPending),
    isError: nearby.isError,
    refetch: () => void nearby.refetch(),
    meta: nearby.data?.meta,
    homes:
      nearby.data && interests.data
        ? withoutRepeats(
            pickHomes(nearby.data.data, interests.data, nearby.data.meta.radiusMiles),
            below,
          )
        : [],
    /** Căn gần nhất, để biết khách đang ở thành phố nào. */
    closest: nearby.data?.data[0],
    /** Xoá mọi điều máy này nhớ về khách. `undefined` khi không có gì để xoá. */
    forget:
      chosen || hasSeen || hasSearched
        ? () => {
            nearbyArea.forget();
            seenHomes.clear();
            recentSearches.clear();
            void queryClient.resetQueries({ queryKey: listingKeys.interests(me.data?.id ?? null) });
          }
        : undefined,
  };

  function pickArea(): { area: NearbyArea | null; source: 'chosen' | 'usual' | 'zone' | 'busy' } {
    if (chosen) return { area: chosen, source: 'chosen' };
    // Trang tĩnh không biết gì về khách, nên đợi tới lúc chạy ở trình duyệt.
    if (!interests.data) return { area: null, source: 'busy' };
    const usual = usualPlace(interests.data);
    if (usual) return { area: usual, source: 'usual' };
    const start = startPlace(areas, utcOffsetHours());
    return { area: start?.place ?? null, source: start?.isInZone ? 'zone' : 'busy' };
  }
}

const LOCATE_TIMEOUT_MS = 10_000;
/** Đứng yên thì dùng lại vị trí máy vừa biết. */
const LOCATE_MAX_AGE_MS = 10 * 60_000;

/** Hỏi vị trí của trình duyệt. Chỉ gọi khi khách bấm nút. Kết quả đã làm tròn. */
export function useLocate({
  onFound,
  onFailed,
}: {
  onFound: (point: NearbyArea) => void;
  onFailed: (reason: 'denied' | 'unavailable') => void;
}) {
  return useMutation({
    mutationFn: () =>
      new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: LOCATE_TIMEOUT_MS,
          maximumAge: LOCATE_MAX_AGE_MS,
        });
      }).then(({ coords: { latitude, longitude } }) =>
        roughPointSchema.parse({ latitude, longitude }),
      ),
    onSuccess: onFound,
    // Máy không hỗ trợ thì `navigator.geolocation` không có, lỗi không mang `code`.
    onError: (error: Error | GeolocationPositionError) =>
      onFailed('code' in error && error.code === 1 ? 'denied' : 'unavailable'),
    networkMode: 'always',
  });
}

/** Hàm nạp sẵn dữ liệu trang chi tiết, gọi khi rê chuột hoặc focus vào card. */
export function usePrefetchListing() {
  const queryClient = useQueryClient();
  return (id: string) => void queryClient.prefetchQuery(listingDetailOptions(id, browserApi));
}

async function putSaved(listingId: string) {
  const { error, response } = await browserApi.PUT('/api/v1/saved-homes/{listingId}', {
    ...SEND_ON_LEAVE,
    params: { path: { listingId } },
  });
  if (!response.ok) throw toHttpError(response.status, error);
}

async function putNote(listingId: string, note: string) {
  const { error, response } = await browserApi.PUT('/api/v1/saved-homes/{listingId}/note', {
    ...SEND_ON_LEAVE,
    params: { path: { listingId } },
    body: { note },
  });
  if (!response.ok) throw toHttpError(response.status, error);
}

/** Ghi chú của một nhà đã lưu. Các lần lưu chạy lần lượt, nên bản gõ sau luôn thắng. */
export function useSaveNote(listingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: `note-${listingId}` },
    mutationFn: (note: string) => putNote(listingId, note),
    // Danh sách đang tải dở có thể mang ghi chú cũ về sau.
    onMutate: () => queryClient.cancelQueries({ queryKey: listingKeys.saved }),
    onSuccess: (_data, note) => {
      queryClient.setQueryData<SavedHome[]>(listingKeys.saved, (homes) =>
        homes?.map((home) => (home.id === listingId ? { ...home, note } : home)),
      );
    },
  });
}

async function putVisit(listingId: string, { rating, checks }: Visit) {
  const { error, response } = await browserApi.PUT('/api/v1/saved-homes/{listingId}/visit', {
    ...SEND_ON_LEAVE,
    params: { path: { listingId } },
    body: { rating, checks },
  });
  if (!response.ok) throw toHttpError(response.status, error);
}

/** Sổ đi xem của một nhà đã lưu. Mỗi lần gửi cả sổ, lần lượt, nên lần bấm sau luôn thắng. */
export function useSaveVisit(listingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: `visit-${listingId}` },
    mutationFn: (visit: Visit) => putVisit(listingId, visit),
    // Danh sách đang tải dở có thể mang sổ cũ về sau.
    onMutate: () => queryClient.cancelQueries({ queryKey: listingKeys.saved }),
    onSuccess: (_data, visit) => {
      queryClient.setQueryData<SavedHome[]>(listingKeys.saved, (homes) =>
        homes?.map((home) => (home.id === listingId ? { ...home, ...visit } : home)),
      );
    },
  });
}

/** Các nhà theo thứ tự `ids`, đọc lại từ API. Nhà đã gỡ thì chỉ đếm, không làm hỏng cả bảng. */
export function useHomesById(ids: string[]) {
  return useQueries({
    queries: ids.map((id) => listingDetailOptions(id, browserApi)),
    combine: (results) => {
      const isGone = (error: Error | null) => error instanceof HttpError && error.status === 404;
      return {
        homes: results.flatMap(({ data }) => data ?? []),
        goneCount: results.filter(({ error }) => isGone(error)).length,
        isPending: results.some((result) => result.isPending),
        isError: results.some(({ error }) => error !== null && !isGone(error)),
        refetch: () => results.forEach((result) => void result.refetch()),
      };
    },
  });
}

/**
 * Lưu hoặc bỏ lưu một nhà: cập nhật danh sách ngay (optimistic), lỗi thì hoàn lại rồi gọi
 * `onFailed`. `needsLogin` đúng khi lỗi vì chưa đăng nhập. Bỏ lưu làm mất ghi chú và sổ đi xem, nên
 * nhà có một trong hai thì gọi `onNoteLost` kèm hàm lấy lại.
 */
export function useToggleSaved(
  listing: ListingCard,
  {
    onFailed,
    onNoteLost,
  }: {
    onFailed: (reason: { needsLogin: boolean }) => void;
    onNoteLost: (restore: () => void) => void;
  },
) {
  const queryClient = useQueryClient();
  const isSaved = useIsSaved(listing.id);
  const restore = useMutation({
    mutationFn: async (home: SavedHome) => {
      await putSaved(listing.id);
      if (home.note) await putNote(listing.id, home.note);
      if (hasVisit(home)) await putVisit(listing.id, home);
    },
    onError: () => onFailed({ needsLogin: false }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: listingKeys.saved }),
  });

  const mutation = useMutation({
    mutationFn: async (nextSaved: boolean) => {
      if (nextSaved) return putSaved(listing.id);
      const { error, response } = await browserApi.DELETE('/api/v1/saved-homes/{listingId}', {
        ...SEND_ON_LEAVE,
        params: { path: { listingId: listing.id } },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onMutate: async (nextSaved) => {
      await queryClient.cancelQueries({ queryKey: listingKeys.saved });
      const previous = queryClient.getQueryData<SavedHome[]>(listingKeys.saved);
      queryClient.setQueryData<SavedHome[]>(listingKeys.saved, (current = []) =>
        nextSaved
          ? [{ ...listing, note: '', rating: null, checks: {} }, ...current]
          : current.filter((home) => home.id !== listing.id),
      );
      return { previous };
    },
    onSuccess: (_data, nextSaved, { previous }) => {
      const home = previous?.find(({ id }) => id === listing.id);
      if (!nextSaved && home && (home.note || hasVisit(home))) {
        onNoteLost(() => restore.mutate(home));
      }
    },
    onError: (error, _next, context) => {
      // Chưa từng tải được danh sách (khách): `setQueryData(undefined)` không xoá được bản tạm.
      if (context?.previous) queryClient.setQueryData(listingKeys.saved, context.previous);
      else void queryClient.resetQueries({ queryKey: listingKeys.saved });
      onFailed({ needsLogin: error instanceof HttpError && error.status === 401 });
    },
    onSettled: () => {
      // Trang tìm nhà chung xếp lại ở lần mở sau, để thẻ vừa bấm không nhảy chỗ.
      void queryClient.invalidateQueries({ queryKey: listingKeys.group, refetchType: 'none' });
      return queryClient.invalidateQueries({ queryKey: listingKeys.saved });
    },
  });

  return { isSaved, toggle: () => mutation.mutate(!isSaved), pending: mutation.isPending };
}

export function useSavedSearches() {
  return useQuery({ ...savedSearchesOptions(browserApi), retry: false });
}

type SaveSearchFailure = 'signed-out' | 'limit' | 'unknown';

function toSaveSearchFailure(error: Error): SaveSearchFailure {
  if (!(error instanceof HttpError)) return 'unknown';
  if (error.status === 401) return 'signed-out';
  return error.code === ERROR_CODES.SAVED_SEARCH_LIMIT ? 'limit' : 'unknown';
}

export function useSaveSearch({
  onSaved,
  onFailed,
}: {
  onSaved: () => void;
  onFailed: (reason: SaveSearchFailure) => void;
}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (filters: SavedSearchFilters) => {
      const { error, response } = await browserApi.POST('/api/v1/saved-searches', {
        body: { filters },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => {
      onSaved();
      return queryClient.invalidateQueries({ queryKey: listingKeys.savedSearches });
    },
    onError: (error) => onFailed(toSaveSearchFailure(error)),
  });
}

/** Mở một tìm kiếm thì nhà ở đó không còn là nhà mới. */
export function useMarkSearchViewed(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error, response } = await browserApi.POST('/api/v1/saved-searches/{id}/viewed', {
        params: { path: { id } },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listingKeys.savedSearches }),
  });
}

/** Bật hoặc tắt email báo nhà mới, viết bằng ngôn ngữ đang xem. */
export function useSetSearchEmail(id: string) {
  const queryClient = useQueryClient();
  const locale = useLocale();
  return useMutation({
    mutationFn: async (isOn: boolean) => {
      const { error, response } = await browserApi.PUT('/api/v1/saved-searches/{id}/email', {
        params: { path: { id } },
        body: { isOn, locale },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listingKeys.savedSearches }),
  });
}

/** Không tải được thì nút không hiện, nên không cần báo lỗi. */
export function usePriceEmail() {
  return useQuery({ ...priceEmailOptions(browserApi), retry: false });
}

/** Bật hoặc tắt email báo giảm giá, viết bằng ngôn ngữ đang xem. */
export function useSetPriceEmail() {
  const queryClient = useQueryClient();
  const locale = useLocale();
  return useMutation({
    mutationFn: async (isOn: boolean) => {
      const { error, response } = await browserApi.PUT('/api/v1/saved-homes/price-emails', {
        body: { isOn, locale },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listingKeys.priceEmail }),
  });
}

const UNSUBSCRIBE_PATHS = {
  searches: '/api/v1/saved-searches/unsubscribe',
  prices: '/api/v1/saved-homes/unsubscribe',
} as const;
/** Loại email đang huỷ: nhà mới theo tìm kiếm, hoặc giảm giá nhà đã lưu. */
export type EmailList = keyof typeof UNSUBSCRIBE_PATHS;

/** Huỷ mọi email của một loại bằng mã trong mail, không cần đăng nhập. */
export function useUnsubscribe(list: EmailList) {
  return useMutation({
    mutationFn: async (token: string) => {
      const { error, response } = await browserApi.POST(UNSUBSCRIBE_PATHS[list], {
        params: { query: { token } },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
  });
}

export function useRemoveSearch(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error, response } = await browserApi.DELETE('/api/v1/saved-searches/{id}', {
        params: { path: { id } },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listingKeys.savedSearches }),
  });
}

export function useManagedListings(filter: ManagedFilter) {
  return useQuery({
    ...managedListingsOptions(filter, browserApi),
    placeholderData: keepPreviousData,
  });
}

export function useManagedListing(
  id: string,
  options: { enabled?: boolean; retry?: boolean } = {},
) {
  return useQuery({ ...managedListingOptions(id, browserApi), ...options });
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
    /** Trả về `id` của nhà vừa lưu. */
    mutationFn: async ({ id, values }: SaveListingInput) => {
      if (id === null) {
        const { data, error, response } = await browserApi.POST('/api/v1/listings', {
          body: values,
        });
        if (!data) throw toHttpError(response.status, error);
        return data.data.id;
      }
      const { error, response } = await browserApi.PATCH('/api/v1/listings/{id}', {
        params: { path: { id } },
        body: values,
      });
      if (!response.ok) throw toHttpError(response.status, error);
      return id;
    },
    onSuccess: refresh,
  });
  /** API không tìm ra địa chỉ trên bản đồ, người dùng cần nhập toạ độ. */
  const isNotLocated =
    mutation.error instanceof HttpError && mutation.error.code === ERROR_CODES.ADDRESS_NOT_LOCATED;
  return { ...mutation, isNotLocated };
}

/** Đổi người đứng tên nhà. */
export function useAssignListing(id: string) {
  const refresh = useRefreshListings();
  return useMutation({
    mutationFn: async (agentId: string) => {
      const { error, response } = await browserApi.PUT('/api/v1/listings/{id}/agent', {
        params: { path: { id } },
        body: { agentId },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: refresh,
  });
}

/** Đổi trạng thái, đổi người phụ trách hoặc gỡ nhiều nhà một lần. */
export function useBulkListings() {
  const refresh = useRefreshListings();
  return useMutation({
    mutationFn: async (input: BulkListingsInput) => {
      const { error, response } = await browserApi.POST('/api/v1/listings/bulk', { body: input });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: refresh,
  });
}

/** File Excel của mọi nhà đang lọc, không chỉ trang đang xem. */
export function useDownloadHomes() {
  return useMutation({
    mutationFn: async ({ page: _page, limit: _limit, ...query }: ManagedFilter) => {
      const { data, error, response } = await browserApi.GET('/api/v1/listings/export', {
        params: { query: { ...query, format: 'xlsx' } },
        parseAs: 'blob',
      });
      if (!data) throw toHttpError(response.status, error);
      downloadFile('homes.xlsx', data);
    },
  });
}

async function sendCsv(body: ImportListingsInput): Promise<ImportResult> {
  const { data, error, response } = await browserApi.POST('/api/v1/listings/import', { body });
  if (!data) throw toHttpError(response.status, error);
  return data.data;
}

const isCsvInvalid = (error: unknown) =>
  error instanceof HttpError && (error.code === ERROR_CODES.CSV_INVALID || error.status === 413);

/** Kiểm tra file, chưa thêm nhà nào. */
export function useCheckCsv() {
  const mutation = useMutation({
    mutationFn: ({ csv, agentId }: Omit<ImportListingsInput, 'start'>) => sendCsv({ csv, agentId }),
  });
  return { ...mutation, isInvalid: isCsvInvalid(mutation.error) };
}

/** Thêm nhà theo từng nhóm. `onStep` nhận kết quả cộng dồn sau mỗi nhóm. */
export function useImportCsv(onStep: (sum: ImportResult) => void) {
  const refresh = useRefreshListings();
  return useMutation({
    mutationFn: async (input: Omit<ImportListingsInput, 'start'>) => {
      let created = 0;
      const skipped: ImportResult['skipped'] = [];
      let start: number | null = 0;
      while (start !== null) {
        const step: ImportResult = await sendCsv({ ...input, start });
        created += step.created;
        skipped.push(...step.skipped);
        onStep({ ...step, created, skipped: [...skipped] });
        start = step.next;
      }
    },
    // Hỏng giữa chừng thì các nhóm trước vẫn đã vào danh sách.
    onSettled: refresh,
  });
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

/** Nhà trở lại ở trạng thái ngừng bán. */
export function useRestoreListing(id: string) {
  const refresh = useRefreshListings();
  return useMutation({
    mutationFn: async () => {
      const { error, response } = await browserApi.POST('/api/v1/listings/{id}/restore', {
        params: { path: { id } },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    // Không chờ tải lại: dòng này rời danh sách, khi đó lời báo thành công sẽ không chạy.
    onSuccess: () => {
      void refresh();
    },
  });
}

export const usePhotos = (id: string) => useQuery(photosOptions(id, browserApi));

/** Sửa danh sách ảnh đang giữ, không cần tải lại. */
function useSetPhotos(id: string) {
  const queryClient = useQueryClient();
  return (change: (photos: ManagedPhoto[]) => ManagedPhoto[]) =>
    queryClient.setQueryData(
      photosOptions(id, browserApi).queryKey,
      (old) => old && { ...old, photos: change(old.photos) },
    );
}

/**
 * Tải ảnh lên lần lượt từng tấm, theo đúng thứ tự đã chọn. Các lượt tải nằm ở bộ nhớ của TanStack
 * Query, nên chạy tiếp khi sang trang khác. Nhận `id` lúc gọi, vì nhà mới chỉ có `id` sau khi lưu.
 */
export function useUploadPhotos() {
  const queryClient = useQueryClient();
  const refresh = useRefreshListings();
  return (id: string, files: File[]) => {
    const mutationKey = listingKeys.photoUploads(id);
    for (const file of files) {
      const upload = queryClient.getMutationCache().build(queryClient, {
        mutationKey,
        scope: { id: mutationKey.join() },
        gcTime: 60 * 60_000,
        mutationFn: async (photo: File) => {
          assertPhotoFile(photo);
          const { data, error, response } = await browserApi.POST('/api/v1/listings/{id}/photos', {
            params: { path: { id } },
            ...photoRequest(photo),
          });
          if (!data) throw toHttpError(response.status, error);
          return data.data;
        },
        onSuccess: (added: ManagedPhoto) => {
          queryClient.setQueryData(
            photosOptions(id, browserApi).queryKey,
            (old) => old && { ...old, photos: [...old.photos, added] },
          );
          releasePreview(file);
          // Chỉ làm mới các trang khác sau tấm cuối.
          if (queryClient.isMutating({ mutationKey }) === 1) void refresh();
        },
      });
      // Lỗi hiện ở danh sách ảnh, từ trạng thái của lượt tải.
      void upload.execute(file).catch(() => undefined);
    }
  };
}

/** Các ảnh của một nhà đang chờ, đang tải hoặc bị lỗi. */
export function usePhotoUploads(id: string) {
  const cache = useQueryClient().getMutationCache();
  const mutationKey = listingKeys.photoUploads(id);
  const uploads = useMutationState({
    filters: { mutationKey, predicate: ({ state }) => state.status !== 'success' },
    select: ({ mutationId, state }) => ({
      id: mutationId,
      file: state.variables as File,
      error: state.error,
      isWaiting: state.isPaused,
    }),
  });
  const dismiss = (uploadId: number) => {
    const failed = cache.find({ mutationKey, predicate: (item) => item.mutationId === uploadId });
    if (failed) cache.remove(failed);
  };
  return { uploads, dismiss };
}

export const useCanUploadPhotos = () => useQuery(canUploadPhotosOptions(browserApi));

/** Lưu thứ tự, mô tả và ngày đêm. Màn hình đổi ngay; các lần lưu chạy lần lượt để không đè nhau. */
export function useUpdatePhotos(id: string) {
  const queryClient = useQueryClient();
  const refresh = useRefreshListings();
  const setPhotos = useSetPhotos(id);
  return useMutation({
    scope: { id: listingKeys.photos(id).join() },
    mutationFn: async (photos: ManagedPhoto[]) => {
      const { error, response } = await browserApi.PATCH('/api/v1/listings/{id}/photos', {
        params: { path: { id } },
        body: {
          photos: photos.map(({ id: photoId, alt, light }) => ({ id: photoId, alt, light })),
        },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onMutate: (photos) => {
      setPhotos(() => photos);
    },
    onSuccess: refresh,
    onError: () => queryClient.invalidateQueries({ queryKey: listingKeys.photos(id) }),
  });
}

export function useRemovePhoto(id: string, photoId: string) {
  const refresh = useRefreshListings();
  const setPhotos = useSetPhotos(id);
  return useMutation({
    scope: { id: listingKeys.photos(id).join() },
    mutationFn: async () => {
      const { error, response } = await browserApi.DELETE(
        '/api/v1/listings/{id}/photos/{photoId}',
        { params: { path: { id, photoId } } },
      );
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => {
      setPhotos((photos) => photos.filter((photo) => photo.id !== photoId));
      void refresh();
    },
  });
}

export const useOpenHouses = (id: string) => useQuery(openHousesOptions(id, browserApi));

/** Xong thì đọc lại danh sách, để đúng thứ tự và bỏ buổi vừa qua. */
function useRefreshOpenHouses(id: string) {
  const queryClient = useQueryClient();
  const refresh = useRefreshListings();
  return async () => {
    void refresh();
    await queryClient.invalidateQueries({ queryKey: listingKeys.openHouses(id) });
  };
}

/** Lý do chưa thêm được, để form chỉ đúng cách sửa. */
function openHouseProblem(error: Error): 'date' | 'limit' | 'add' {
  const code = error instanceof HttpError ? error.code : null;
  if (code === ERROR_CODES.OPEN_HOUSE_DATE) return 'date';
  return code === ERROR_CODES.OPEN_HOUSE_LIMIT ? 'limit' : 'add';
}

export function useAddOpenHouse(id: string) {
  const refresh = useRefreshOpenHouses(id);
  const mutation = useMutation({
    mutationFn: async (body: CreateOpenHouseInput) => {
      const { error, response } = await browserApi.POST('/api/v1/listings/{id}/open-houses', {
        params: { path: { id } },
        body,
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: refresh,
  });
  return { ...mutation, problem: mutation.isError ? openHouseProblem(mutation.error) : null };
}

export function useRemoveOpenHouse(id: string) {
  const refresh = useRefreshOpenHouses(id);
  return useMutation({
    mutationFn: async (openHouseId: string) => {
      const { error, response } = await browserApi.DELETE(
        '/api/v1/listings/{id}/open-houses/{openHouseId}',
        { params: { path: { id, openHouseId } } },
      );
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: refresh,
  });
}

export const useReportLink = (id: string) => useQuery(reportLinkOptions(id, browserApi));

/** Tạo link cho chủ nhà. Link tạo trước đó hết dùng được. */
export function useShareReport(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await browserApi.POST('/api/v1/listings/{id}/report-link', {
        params: { path: { id } },
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data.token;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: listingKeys.managed });
    },
  });
}

export function useStopReport(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error, response } = await browserApi.DELETE('/api/v1/listings/{id}/report-link', {
        params: { path: { id } },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listingKeys.managed }),
  });
}

const statusOf = (error: Error | null) => (error instanceof HttpError ? error.status : null);

export function useHomeReport(token: string) {
  const report = useQuery(homeReportOptions(token, browserApi));
  // Thiếu mã hay mã hỏng thì API cũng trả 400.
  return { ...report, isMissing: statusOf(report.error) === 400 } as const;
}

/** Số liệu nhà của chính người xem. `isMissing` khi agent chưa đăng hoặc đã gỡ nhà. */
export function useSaleReport(saleId: string) {
  const report = useQuery(saleReportOptions(saleId, browserApi));
  return { ...report, isMissing: statusOf(report.error) === 404 } as const;
}

/** Báo có người mở trang nhà, một lần mỗi phiên của trình duyệt. Hỏng thì thôi. */
export function useCountView(id: string) {
  useEffect(() => {
    if (!countedHomes.add(id)) return;
    void browserApi
      .POST('/api/v1/listings/{id}/view', { ...SEND_ON_LEAVE, params: { path: { id } } })
      .catch(() => undefined);
  }, [id]);
}

export function useHomeOffer(token: string) {
  const offer = useQuery(homeOfferOptions(token, browserApi));
  const isLinkInvalid = offer.error instanceof HttpError && offer.error.status === 400;
  return { ...offer, isLinkInvalid } as const;
}

/** Khách nói thích một căn hay không. Thấy ngay, lỗi thì trả lại như cũ. */
export function useHomeOpinion(token: string, listingId: string) {
  const queryClient = useQueryClient();
  const write = (opinion: HomeOpinion) =>
    queryClient.setQueryData(
      homeOfferOptions(token, browserApi).queryKey,
      (offer) =>
        offer && {
          ...offer,
          homes: offer.homes.map((home) => (home.id === listingId ? { ...home, opinion } : home)),
        },
    );
  return useMutation({
    // Bấm nhanh hai lần thì gửi lần lượt, lần sau cùng thắng.
    scope: { id: `home-opinion-${listingId}` },
    mutationFn: async ({ next }: { next: HomeOpinion; previous: HomeOpinion }) => {
      const { error, response } = await browserApi.POST('/api/v1/homes-for-you/opinion', {
        ...SEND_ON_LEAVE,
        body: { token, listingId, opinion: next },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onMutate: ({ next }) => void write(next),
    onError: (_error, { previous }) => void write(previous),
  });
}

export function useCreateLead() {
  const mutation = useMutation({
    mutationFn: async (input: CreateLeadInput) => {
      const { data, error, response } = await browserApi.POST('/api/v1/leads', { body: input });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
  /** Gửi quá nhiều lần trong thời gian ngắn, cần thông báo khác lỗi thường. */
  const isRateLimited = mutation.error instanceof HttpError && mutation.error.status === 429;
  return { ...mutation, isRateLimited };
}

export function useSearchGroup() {
  return useQuery({ ...searchGroupOptions(browserApi), retry: false });
}

export function useSearchGroupHomes(page: number) {
  return useQuery({
    ...searchGroupHomesOptions(page, browserApi),
    retry: false,
    placeholderData: keepPreviousData,
  });
}

/** Tạo link mời dùng một lần. Link tạo trước đó hết dùng được. */
export function useInviteToGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await browserApi.POST('/api/v1/search-group/invite');
      if (!data) throw toHttpError(response.status, error);
      return data.data.token;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: listingKeys.group });
    },
  });
}

/** Vì sao lời mời tìm nhà chung không dùng được. */
function groupErrorKey(error: Error | null) {
  if (!error) return null;
  const code = error instanceof HttpError ? error.code : null;
  if (code === ERROR_CODES.LINK_INVALID || code === ERROR_CODES.VALIDATION_ERROR) {
    return 'together.invalid';
  }
  if (code === ERROR_CODES.CONFLICT) return 'together.busy';
  return code === ERROR_CODES.UNPROCESSABLE_ENTITY ? 'together.full' : 'errors.hint';
}

export function useGroupOffer(token: string) {
  const offer = useQuery(searchGroupOfferOptions(token, browserApi));
  const needsLogin = offer.error instanceof HttpError && offer.error.status === 401;
  return { ...offer, needsLogin, errorKey: groupErrorKey(offer.error) } as const;
}

export function useJoinGroup(token: string) {
  const queryClient = useQueryClient();
  const join = useMutation({
    mutationFn: async () => {
      const { error, response } = await browserApi.POST('/api/v1/search-group/join', {
        body: { token },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listingKeys.group }),
  });
  return { ...join, errorKey: groupErrorKey(join.error) } as const;
}

export function useLeaveGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error, response } = await browserApi.DELETE('/api/v1/search-group');
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listingKeys.group }),
  });
}
