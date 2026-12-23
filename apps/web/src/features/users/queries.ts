import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import type { UserSearch } from '@homes/shared';
import { accountKey } from '@/lib/api/account-key';
import { toHttpError } from '@/lib/api/http-error';
import type { Api } from '@/lib/api/types';

export type UserFilter = Pick<UserSearch, 'text' | 'role'>;

const userKeys = {
  all: [...accountKey, 'users'] as const,
  list: (filter: UserFilter) => [...userKeys.all, 'list', filter] as const,
  detail: (id: string) => [...userKeys.all, 'detail', id] as const,
  brokerages: [...accountKey, 'brokerages'] as const,
};

export function usersOptions(filter: UserFilter, api: Api) {
  return infiniteQueryOptions({
    queryKey: userKeys.list(filter),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error, response } = await api.POST('/api/v1/users/search', {
        body: { ...filter, cursor: pageParam },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data;
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
}

export function userOptions(id: string, api: Api) {
  return queryOptions({
    queryKey: userKeys.detail(id),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/users/{id}', {
        params: { path: { id } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}

export function brokeragesOptions(api: Api) {
  return queryOptions({
    queryKey: userKeys.brokerages,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/brokerages', { signal });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}
