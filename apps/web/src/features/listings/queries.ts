import { infiniteQueryOptions, queryOptions, skipToken } from '@tanstack/react-query';
import type { Bbox, ListingBoundaryQuery, ListingFilters, NearbyHomesInput } from '@homes/shared';
import type { ManagedFilter } from './search-params';
import { accountKey } from '@/lib/api/account-key';
import { toHttpError } from '@/lib/api/http-error';
import { orNull } from '@/lib/api/or-null';
import type { Api } from '@/lib/api/types';
import type { Interests } from './nearby';

/** Mọi key của listing đi qua đây để invalidate đúng chỗ. */
export const listingKeys = {
  all: ['listings'] as const,
  search: (filters: ListingFilters) => [...listingKeys.all, 'search', filters] as const,
  map: (filters: Omit<ListingFilters, 'sort'>, bbox: Bbox | null) =>
    [...listingKeys.all, 'map', filters, bbox] as const,
  count: (filters: Omit<ListingFilters, 'sort'>, bbox: Bbox | null) =>
    [...listingKeys.all, 'count', filters, bbox] as const,
  boundary: (place: ListingBoundaryQuery) => ['boundary', place] as const,
  relax: (filters: Omit<ListingFilters, 'sort'>, bbox: Bbox | null) =>
    [...listingKeys.all, 'relax', filters, bbox] as const,
  agent: (agentId: string, after: string) => [...listingKeys.all, 'agent', agentId, after] as const,
  areas: () => [...listingKeys.all, 'areas'] as const,
  detail: (id: string) => [...listingKeys.all, 'detail', id] as const,
  nearby: (near: NearbyHomesInput['near'] | null) => [...listingKeys.all, 'nearby', near] as const,
  /** Theo từng người, để đăng nhập hay đăng xuất thì gợi ý đổi theo. */
  interests: (userId: string | null) => [...accountKey, 'interests', userId] as const,
  saved: ['saved-homes'] as const,
  savedSearches: ['saved-searches'] as const,
  priceEmail: ['price-email'] as const,
  group: [...accountKey, 'search-group'] as const,
  groupHomes: (page: number) => [...listingKeys.group, 'homes', page] as const,
  groupOffer: (token: string) => [...accountKey, 'search-group-offer', token] as const,
  managed: [...accountKey, 'homes'] as const,
  managedList: (filter: ManagedFilter) => [...listingKeys.managed, 'list', filter] as const,
  managedDetail: (id: string) => [...listingKeys.managed, 'detail', id] as const,
  photos: (id: string) => [...accountKey, 'home-photos', id] as const,
  openHouses: (id: string) => [...accountKey, 'open-houses', id] as const,
  /** Dưới `managed`, để đổi link thì lịch sử của căn nhà cũng đọc lại. */
  reportLink: (id: string) => [...listingKeys.managed, 'report-link', id] as const,
  report: (token: string) => ['home-report', token] as const,
  /** Ngoài `mySalesKey`: `patchItem` ở đó chỉ hiểu danh sách. */
  saleReport: (saleId: string) => [...accountKey, 'sale-report', saleId] as const,
  offer: (token: string) => ['homes-for-you', token] as const,
  photoUploads: (id: string) => [...listingKeys.photos(id), 'upload'] as const,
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

/** Số nhà tối đa trên một khung bản đồ, bằng giới hạn của API. */
export const MAP_LIMIT = 200;

/** Nhà trong khung bản đồ. `bbox` là `null` thì không gọi. */
export function listingsInMapOptions(
  { sort: _sort, ...filters }: ListingFilters,
  bbox: Bbox | null,
  api: Api,
) {
  return queryOptions({
    queryKey: listingKeys.map(filters, bbox),
    queryFn: bbox
      ? async ({ signal }) => {
          const { data, error, response } = await api.GET('/api/v1/listings/map', {
            params: { query: { ...filters, bbox: bbox.join(','), limit: MAP_LIMIT } },
            signal,
          });
          if (!data) throw toHttpError(response.status, error);
          return data.data;
        }
      : skipToken,
  });
}

/** Nhà gần một nơi. POST để vị trí của khách không nằm trên URL. */
export function nearbyHomesOptions(near: NearbyHomesInput['near'] | null, api: Api) {
  return queryOptions({
    queryKey: listingKeys.nearby(near),
    queryFn: near
      ? async ({ signal }) => {
          const { data, error, response } = await api.POST('/api/v1/listings/nearby', {
            body: { near },
            signal,
          });
          if (!data) throw toHttpError(response.status, error);
          return data;
        }
      : skipToken,
  });
}

/**
 * Nhà đã xem, đã lưu và những lần tìm của người này. Đọc một lần mỗi khi mở trang, để thẻ nhà không
 * đổi chỗ lúc khách vừa bấm lưu. Phần nào không tải được thì coi như không có.
 */
export function interestsOptions(
  userId: string | null,
  readLocal: () => { seenIds: string[]; searches: Interests['searches'] },
  api: Api,
) {
  return queryOptions({
    queryKey: listingKeys.interests(userId),
    queryFn: async ({ client }): Promise<Interests> => {
      const { seenIds, searches: recent } = readLocal();
      const orEmpty = <T>(list: Promise<T[]>) => list.catch((): T[] => []);
      const [seen, saved, searches] = await Promise.all([
        Promise.allSettled(
          seenIds.map((id) => client.ensureQueryData(listingDetailOptions(id, api))),
        ),
        userId ? orEmpty(client.ensureQueryData(savedHomesOptions(api))) : [],
        userId ? orEmpty(client.ensureQueryData(savedSearchesOptions(api))) : [],
      ]);
      return {
        seen: seen.flatMap((home) => (home.status === 'fulfilled' ? [home.value] : [])),
        saved,
        searches: [...searches.map(({ filters }) => filters), ...recent],
      };
    },
    staleTime: Infinity,
    gcTime: 0,
  });
}

/** Tổng số nhà khớp, vì danh sách và bản đồ chỉ tải một phần. */
export function countOptions(
  { sort: _sort, ...filters }: ListingFilters,
  bbox: Bbox | null,
  api: Api,
) {
  return queryOptions({
    queryKey: listingKeys.count(filters, bbox),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/listings/count', {
        params: { query: { ...filters, bbox: bbox?.join(',') } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data.count;
    },
  });
}

/** Ranh giới của bang, thành phố hoặc ZIP đang tìm. */
export function boundaryOptions(place: ListingBoundaryQuery, api: Api) {
  return queryOptions({
    queryKey: listingKeys.boundary(place),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/listings/boundary', {
        params: { query: place },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data?.areas ?? null;
    },
    staleTime: Infinity,
  });
}

/** Bỏ điều kiện nào thì có nhà. */
export function relaxOptions(
  { sort: _sort, ...filters }: ListingFilters,
  bbox: Bbox | null,
  api: Api,
) {
  return queryOptions({
    queryKey: listingKeys.relax(filters, bbox),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/listings/relax', {
        params: { query: { ...filters, bbox: bbox?.join(',') } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

/** Thành phố có nhiều nhà bán nhất, dùng làm gợi ý khi tìm. */
export function areasOptions(api: Api) {
  return queryOptions({
    queryKey: listingKeys.areas(),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/listings/areas', { signal });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    staleTime: 5 * 60_000,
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

/** Email báo giảm giá các nhà đã lưu: đang bật, đang tắt, hay máy chủ chưa gửi được. */
export function priceEmailOptions(api: Api) {
  return queryOptions({
    queryKey: listingKeys.priceEmail,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/saved-homes/price-emails', {
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data.email;
    },
  });
}

/** Người cùng tìm nhà với mình, `null` khi chưa ở nhóm nào. */
export function searchGroupOptions(api: Api) {
  return queryOptions({
    queryKey: listingKeys.group,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/search-group', { signal });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

export function searchGroupHomesOptions(page: number, api: Api) {
  return queryOptions({
    queryKey: listingKeys.groupHomes(page),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/search-group/homes', {
        params: { query: { page } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
  });
}

/** Ai đang ở trong nhóm mà lời mời này mở ra. */
export function searchGroupOfferOptions(token: string, api: Api) {
  return queryOptions({
    queryKey: listingKeys.groupOffer(token),
    queryFn: async () => {
      const { data, error, response } = await api.POST('/api/v1/search-group/offer', {
        body: { token },
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data.names;
    },
    retry: false,
  });
}

export function savedSearchesOptions(api: Api) {
  return queryOptions({
    queryKey: listingKeys.savedSearches,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/saved-searches', { signal });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

/** Một trang nhà trong trang quản lý. */
export function managedListingsOptions(filter: ManagedFilter, api: Api) {
  return queryOptions({
    queryKey: listingKeys.managedList(filter),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/listings/managed', {
        params: { query: filter },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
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

/** Ảnh trong trang sửa nhà, kèm việc máy chủ có nhận ảnh mới hay không. */
export function photosOptions(id: string, api: Api) {
  return queryOptions({
    queryKey: listingKeys.photos(id),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/listings/{id}/photos', {
        params: { path: { id } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

/** Máy chủ có nhận ảnh không, hỏi trước khi có nhà. */
export function canUploadPhotosOptions(api: Api) {
  return queryOptions({
    queryKey: [...accountKey, 'can-upload-photos'],
    staleTime: Infinity,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/listings/photo-upload', { signal });
      if (!data) throw toHttpError(response.status, error);
      return data.data.canUpload;
    },
  });
}

export function openHousesOptions(id: string, api: Api) {
  return queryOptions({
    queryKey: listingKeys.openHouses(id),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/listings/{id}/open-houses', {
        params: { path: { id } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

/** Link đang chạy của chủ nhà, `null` khi chưa chia sẻ. */
export function reportLinkOptions(id: string, api: Api) {
  return queryOptions({
    queryKey: listingKeys.reportLink(id),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/listings/{id}/report-link', {
        params: { path: { id } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

/** Trang theo dõi của chủ nhà. */
export function homeReportOptions(token: string, api: Api) {
  return queryOptions({
    queryKey: listingKeys.report(token),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.POST('/api/v1/home-report', {
        body: { token },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    retry: false,
  });
}

/** Như `homeReportOptions`, cho chủ nhà đã đăng nhập. `saleId` là yêu cầu bán của họ. */
export function saleReportOptions(saleId: string, api: Api) {
  return queryOptions({
    queryKey: listingKeys.saleReport(saleId),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/users/me/sales/{id}/report', {
        params: { path: { id: saleId } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    retry: false,
  });
}

/** Nhà agent chọn cho khách, mở bằng link riêng, không cần đăng nhập. */
export function homeOfferOptions(token: string, api: Api) {
  return queryOptions({
    queryKey: listingKeys.offer(token),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.POST('/api/v1/homes-for-you', {
        body: { token },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    retry: false,
  });
}

/** Một trang nhà đang bán của một agent, mới nhất trước. */
export async function fetchAgentHomes(agentId: string, cursor: string | undefined, api: Api) {
  const { data, error, response } = await api.GET('/api/v1/listings', {
    params: { query: { agentId, status: 'active', sort: 'newest', limit: 50, cursor } },
  });
  if (!data) throw toHttpError(response.status, error);
  return data;
}

/** Các trang sau `after`: trang của agent dựng sẵn trang đầu ở server. */
export function moreAgentHomesOptions(agentId: string, after: string, api: Api) {
  return infiniteQueryOptions({
    queryKey: listingKeys.agent(agentId, after),
    initialPageParam: after,
    queryFn: ({ pageParam }) => fetchAgentHomes(agentId, pageParam, api),
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}

/** Nhà tương tự ở trang chi tiết, gọi ở server. Không tải được thì là mảng rỗng. */
export async function fetchSimilarHomes(id: string, api: Api) {
  const request = api.GET('/api/v1/listings/{id}/similar', { params: { path: { id } } });
  return (await orNull(request))?.data ?? [];
}

/** Một lô trang nhà cho sitemap, và tổng số lô. Lỗi thì ném, để Google giữ bản cũ. */
export async function fetchSitemapHomes(page: number, api: Api) {
  const { data, error, response } = await api.GET('/api/v1/listings/sitemap', {
    params: { query: { page } },
  });
  if (!data) throw toHttpError(response.status, error);
  return data;
}

/** Mọi thành phố đang có nhà bán, `null` khi không tải được. Gọi ở server. */
export async function fetchCities(api: Api) {
  return (await orNull(api.GET('/api/v1/listings/cities')))?.data ?? null;
}

/** Trang thành phố và ZIP đủ nhà để lập chỉ mục. */
export async function fetchSitemapAreas(api: Api) {
  const { data, error, response } = await api.GET('/api/v1/listings/sitemap/areas');
  if (!data) throw toHttpError(response.status, error);
  return data.data;
}

/** Số nhà ở trang khu vực; còn lại xem ở trang tìm nhà. */
const AREA_COUNT = 24;

/** Dùng khi chưa từng có nhà ở thành phố đó, nên không có tên thật để lấy. */
const titleCase = (slug: string) =>
  slug
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

/** Số khu vực khác gợi ý ở cuối trang. */
const OTHER_AREAS = 3;

/** Trang khu vực: thành phố theo slug trên URL, hoặc một ZIP của thành phố đó. Gọi ở server. */
export async function fetchArea(state: string, citySlug: string, zip: string | null, api: Api) {
  const name = await api.GET('/api/v1/listings/areas/{state}/{city}', {
    params: { path: { state, city: citySlug } },
  });
  if (!name.data) throw toHttpError(name.response.status, name.error);
  const stateCode = state.toUpperCase();
  const city = name.data.data?.city ?? titleCase(citySlug);
  const [{ data, error, response }, cities] = await Promise.all([
    api.GET('/api/v1/listings', {
      params: {
        query: {
          state: stateCode,
          city,
          zip: zip ?? undefined,
          status: 'active',
          sort: 'newest',
          limit: AREA_COUNT,
        },
      },
    }),
    fetchCities(api),
  ]);
  if (!data) throw toHttpError(response.status, error);
  return {
    city,
    state: stateCode,
    zip,
    cityPlace: `${city}, ${stateCode}`,
    place: zip ? `${city}, ${stateCode} ${zip}` : `${city}, ${stateCode}`,
    zips: name.data.data?.zips ?? [],
    listings: data.data,
    /** Số liệu cả thành phố. `null` khi không có nhà bán, hoặc không tải được. */
    summary: cities?.find((area) => area.state === stateCode && area.city === city) ?? null,
    /** Cùng bang đứng trước, rồi tới nơi nhiều nhà. */
    others: (cities ?? [])
      .filter((area) => area.state !== stateCode || area.city !== city)
      .sort((a, b) => Number(b.state === stateCode) - Number(a.state === stateCode))
      .slice(0, OTHER_AREAS),
  };
}
export type Area = Awaited<ReturnType<typeof fetchArea>>;

/** Số nhà ở phần "Nhà mới nhất" của trang chủ. */
const NEWEST_COUNT = 5;
/** Lấy dư để chọn được nhà khác thành phố, khác ảnh cho các khung ở đầu trang. */
const HOME_COUNT = 24;

/** Dữ liệu trang chủ, gọi ở server. Phần nào không tải được thì là `null`. */
export async function fetchHomePage(api: Api) {
  const [newest, areas] = await Promise.all([
    orNull(
      api.GET('/api/v1/listings', {
        params: { query: { status: 'active', sort: 'newest', limit: HOME_COUNT } },
      }),
    ),
    orNull(api.GET('/api/v1/listings/areas')),
  ]);
  return {
    newest: newest?.data.slice(0, NEWEST_COUNT) ?? null,
    /** Các nhà mới kế tiếp, để chọn cho đầu trang. */
    more: newest?.data.slice(NEWEST_COUNT) ?? [],
    areas: areas?.data ?? [],
    totalHomes: areas?.meta.totalHomes ?? null,
    totalAreas: areas?.meta.totalAreas ?? 0,
  };
}
