import type { Assignee } from '@homes/shared';
import { queryOptions } from '@tanstack/react-query';
import { accountKey } from './account-key';
import { toHttpError } from './http-error';
import type { Api } from './types';

/** Người giao việc được, dùng cho nhà, khách và yêu cầu bán nhà. Chỉ quản lý và ADMIN đọc được. */
export function assigneesOptions(api: Api) {
  return queryOptions({
    queryKey: [...accountKey, 'assignees'],
    queryFn: async ({ signal }): Promise<Assignee[]> => {
      const { data, error, response } = await api.GET('/api/v1/brokerages/assignees', { signal });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}
