import type {
  InboxCounts,
  LeadConversation,
  LeadQuery,
  ListingStatus,
  Overview,
  SentMessage,
} from '@homes/shared';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { accountKey, inboxCountsKey, overviewKey, sentMessagesKey } from '@/lib/api/account-key';
import { toHttpError } from '@/lib/api/http-error';
import type { Api } from '@/lib/api/types';

/** `text`: chữ đang tìm, chỉ gửi trong thân request vì là dữ liệu cá nhân. */
export type InboxFilter = Pick<LeadQuery, 'status' | 'agentId' | 'due' | 'sameClientAs'> & {
  text?: string;
};

export const leadKeys = {
  lists: [...accountKey, 'leads'] as const,
  sent: sentMessagesKey,
  /** Nằm dưới `sent`, nên có việc mới thì cũng được tải lại. */
  received: (id: string) => [...sentMessagesKey, 'homes', id] as const,
  homes: [...accountKey, 'client-homes'] as const,
  /** Ngoài `lists`: không phải danh sách tin nên `patchItem` không đụng tới. */
  client: (id: string) => [...accountKey, 'client', id] as const,
  allHomeSets: [...accountKey, 'home-sets'] as const,
  homeSets: (id: string) => [...leadKeys.allHomeSets, id] as const,
  visit: (token: string) => ['visit', token] as const,
};

export function leadsOptions({ text, ...filter }: InboxFilter, api: Api) {
  return infiniteQueryOptions({
    queryKey: [...leadKeys.lists, 'list', text ?? '', filter],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const query = { ...filter, cursor: pageParam };
      const { data, error, response } = text
        ? await api.POST('/api/v1/leads/search', { body: { ...query, text }, signal })
        : await api.GET('/api/v1/leads', { params: { query }, signal });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}

/** Buổi hẹn từ hôm nay, gần nhất trước. Nằm trong `lists` để ghi chú và trạng thái đổi theo ngay. */
export function toursOptions(agentId: string | undefined, api: Api) {
  return infiniteQueryOptions({
    queryKey: [...leadKeys.lists, 'tours', agentId ?? ''],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error, response } = await api.GET('/api/v1/leads/tours', {
        params: { query: { agentId, cursor: pageParam } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}

/** Tin mình đã gửi cho agent, bằng email đã xác minh. */
export function sentMessagesOptions(api: Api) {
  return infiniteQueryOptions({
    queryKey: leadKeys.sent,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error, response } = await api.GET('/api/v1/users/me/messages', {
        params: { query: { cursor: pageParam } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}

export function overviewOptions(api: Api) {
  return queryOptions({
    queryKey: overviewKey,
    queryFn: async ({ signal }): Promise<Overview> => {
      const { data, error, response } = await api.GET('/api/v1/leads/overview', { signal });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

/** Lúc có lời gần nhất của một trong hai bên. */
export const lastTurnAt = ({ createdAt, replies, lastHomes }: SentMessage): string =>
  [createdAt, replies[0]?.createdAt ?? '', lastHomes?.at ?? ''].reduce((a, b) => (a > b ? a : b));

/** Các lần agent gửi nhà trong một tin, mới nhất trước. */
export function receivedHomesOptions(id: string, api: Api) {
  return infiniteQueryOptions({
    queryKey: leadKeys.received(id),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error, response } = await api.GET('/api/v1/users/me/messages/{id}/homes', {
        params: { path: { id }, query: { cursor: pageParam, limit: 5 } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}

/** Lời nhắn, giờ hẹn và trạng thái mới nhất của một tin đang mở. */
export function leadConversationOptions(id: string, api: Api) {
  return queryOptions({
    queryKey: [...accountKey, 'lead-conversation', id],
    staleTime: 0,
    queryFn: async (): Promise<LeadConversation> => {
      const { data, error, response } = await api.GET('/api/v1/leads/{id}/conversation', {
        params: { path: { id } },
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

/** Số tin chưa ai trả lời. Không ghi nhật ký vì không có dữ liệu của khách. */
export function inboxCountsOptions(api: Api) {
  return queryOptions({
    queryKey: inboxCountsKey,
    queryFn: async (): Promise<InboxCounts> => {
      const { data, error, response } = await api.GET('/api/v1/leads/counts');
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    retry: false,
  });
}

/** Vài nhà khớp nhất, để chọn khi thêm khách bằng tay. */
export function clientHomesOptions(text: string, status: ListingStatus | undefined, api: Api) {
  return queryOptions({
    queryKey: [...leadKeys.homes, text, status ?? ''],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/listings/managed', {
        params: { query: { text, status, limit: 5 } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

export function clientOptions(id: string, api: Api) {
  return queryOptions({
    queryKey: leadKeys.client(id),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/leads/{id}', {
        params: { path: { id } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

/** Các bộ nhà đã gửi cho khách này, mới nhất trước. */
export function homeSetsOptions(id: string, api: Api) {
  return infiniteQueryOptions({
    queryKey: leadKeys.homeSets(id),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error, response } = await api.GET('/api/v1/leads/{id}/home-sets', {
        params: { path: { id }, query: { cursor: pageParam } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}

/** Buổi xem nhà mở bằng link riêng, không cần đăng nhập. */
export function visitOptions(token: string, api: Api) {
  return queryOptions({
    queryKey: leadKeys.visit(token),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.POST('/api/v1/visit', {
        body: { token },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    retry: false,
  });
}
