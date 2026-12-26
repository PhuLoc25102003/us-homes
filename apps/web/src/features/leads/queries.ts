import type { InboxCounts, InboxQuery, Overview, Thread, ThreadChanges } from '@homes/shared';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { accountKey, inboxCountsKey, overviewKey, sentMessagesKey } from '@/lib/api/account-key';
import { toHttpError } from '@/lib/api/http-error';
import type { Api } from '@/lib/api/types';

/** `text`: chữ đang tìm, chỉ gửi trong thân request vì là dữ liệu cá nhân. */
export type InboxFilter = Pick<InboxQuery, 'status' | 'agentId' | 'due'> & {
  text?: string;
};

const inboxKey = [...accountKey, 'leads'] as const;

export const leadKeys = {
  /** Cả hộp thư: danh sách, cuộc đang mở và lời trong đó. */
  inbox: inboxKey,
  /** Mọi nơi có thông tin của một tin, để đổi trạng thái là đổi hết. Xem `patchLead`. */
  lists: [...inboxKey, 'lists'] as const,
  /** Ngoài `lists`: đổi trạng thái một tin không được huỷ lượt đang tải lời nhắn. */
  turns: [...inboxKey, 'turns'] as const,
  allHomeSets: [...accountKey, 'home-sets'] as const,
  homeSets: (id: string) => [...leadKeys.allHomeSets, id] as const,
  visit: (token: string) => ['visit', token] as const,
};

/** Mỗi khách một dòng, vừa có việc mới thì đứng trước. */
export function threadsOptions({ text, ...filter }: InboxFilter, api: Api) {
  return infiniteQueryOptions({
    queryKey: [...leadKeys.lists, 'threads', text ?? '', filter],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const query = { ...filter, cursor: pageParam };
      const { data, error, response } = text
        ? await api.POST('/api/v1/leads/threads/search', { body: { ...query, text }, signal })
        : await api.GET('/api/v1/leads/threads', { params: { query }, signal });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}

/** Một cuộc, mở bằng mã của nó hoặc của một tin trong đó. */
export function threadOptions(id: string, api: Api) {
  return queryOptions({
    queryKey: [...leadKeys.lists, 'thread', id],
    queryFn: async ({ signal }): Promise<Thread> => {
      const { data, error, response } = await api.GET('/api/v1/leads/threads/{id}', {
        params: { path: { id } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

/** Phần vừa đổi của cuộc đang mở. Không ghi nhật ký, nên hỏi lại bao nhiêu lần cũng được. */
export function threadChangesOptions(id: string, api: Api) {
  return queryOptions({
    queryKey: [...accountKey, 'thread-changes', id],
    staleTime: 0,
    queryFn: async (): Promise<ThreadChanges> => {
      const { data, error, response } = await api.GET('/api/v1/leads/threads/{id}/changes', {
        params: { path: { id } },
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

/** Câu hỏi, lời nhắn và nhà đã gửi, mới nhất trước. */
export function turnsOptions(threadId: string, api: Api) {
  return infiniteQueryOptions({
    queryKey: [...leadKeys.turns, threadId],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error, response } = await api.GET('/api/v1/leads/threads/{id}/turns', {
        params: { path: { id: threadId }, query: { cursor: pageParam } },
        signal,
      });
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

/**
 * Phía khách. Có `token` là khách vãng lai mở bằng link trong mail; không có thì là người đang đăng nhập,
 * và mọi thứ nằm dưới `sentMessagesKey` để có việc mới thì tải lại.
 */
export const clientKeys = {
  root: (token?: string) => (token ? (['chat', token] as const) : sentMessagesKey),
  turns: (token?: string) => [...clientKeys.root(token), 'turns'] as const,
};

/** Mỗi agent một cuộc trò chuyện. */
export function clientThreadsOptions(api: Api) {
  return infiniteQueryOptions({
    queryKey: [...clientKeys.root(), 'list'],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error, response } = await api.GET('/api/v1/users/me/threads', {
        params: { query: { cursor: pageParam } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}

/** Cuộc trò chuyện mở bằng link trong mail, không cần đăng nhập. */
export function chatOptions(token: string, api: Api) {
  return queryOptions({
    queryKey: [...clientKeys.root(token), 'thread'],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.POST('/api/v1/chat', {
        body: { token },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    retry: false,
  });
}

export function clientTurnsOptions(threadId: string, token: string | undefined, api: Api) {
  return infiniteQueryOptions({
    queryKey: [...clientKeys.turns(token), threadId],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam: cursor, signal }) => {
      const { data, error, response } = token
        ? await api.POST('/api/v1/chat/turns', { body: { token, cursor }, signal })
        : await api.GET('/api/v1/users/me/threads/{id}/turns', {
            params: { path: { id: threadId }, query: { cursor } },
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
