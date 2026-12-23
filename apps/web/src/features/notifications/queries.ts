import { queryOptions } from '@tanstack/react-query';
import { accountKey } from '@/lib/api/account-key';
import { toHttpError } from '@/lib/api/http-error';
import type { Api } from '@/lib/api/types';

export const notificationKeys = { all: [...accountKey, 'notifications'] as const };

export function notificationsOptions(api: Api) {
  return queryOptions({
    queryKey: notificationKeys.all,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/notifications', { signal });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}
