'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UpdateUserAccessInput } from '@homes/shared';
import { useRouter } from 'next/navigation';
import { accountKey } from '@/lib/api/account-key';
import { browserApi } from '@/lib/api/client';
import { HttpError, toHttpError } from '@/lib/api/http-error';
import {
  brokerageSizesOptions,
  brokeragesOptions,
  siteOverviewOptions,
  userOptions,
  usersOptions,
  type BrokerageFilter,
  type UserFilter,
} from './queries';

export const useUsers = (filter: UserFilter) =>
  useQuery({ ...usersOptions(filter, browserApi), placeholderData: keepPreviousData });

export const useUser = (id: string) => useQuery(userOptions(id, browserApi));

export const useSiteOverview = () => useQuery(siteOverviewOptions(browserApi));

export const useBrokerageSizes = (filter: BrokerageFilter) =>
  useQuery({ ...brokerageSizesOptions(filter, browserApi), placeholderData: keepPreviousData });

export const useBrokerages = () => useQuery(brokeragesOptions(browserApi));

/** Đổi quyền của một người có thể đổi cả nhà, khách, nhân viên và lịch sử: tải lại mọi thứ đang mở. */
function useRefreshAccounts() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return () => {
    router.refresh();
    void queryClient.invalidateQueries({ queryKey: accountKey });
  };
}

export function useUpdateUserAccess(id: string) {
  const refresh = useRefreshAccounts();
  const mutation = useMutation({
    mutationFn: async (body: UpdateUserAccessInput) => {
      const { error, response } = await browserApi.PATCH('/api/v1/users/{id}', {
        params: { path: { id } },
        body,
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: refresh,
  });
  /** Chưa xác minh email thì không được trao quyền nhân viên. */
  const isUnverified = mutation.error instanceof HttpError && mutation.error.status === 409;
  return { ...mutation, isUnverified };
}

export function useSetUserLocked(id: string) {
  const refresh = useRefreshAccounts();
  return useMutation({
    mutationFn: async (isLocked: boolean) => {
      const { error, response } = await browserApi.POST(
        isLocked ? '/api/v1/users/{id}/lock' : '/api/v1/users/{id}/unlock',
        { params: { path: { id } } },
      );
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: refresh,
  });
}
